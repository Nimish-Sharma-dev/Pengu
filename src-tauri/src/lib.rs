use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Deserialize;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const WINDOW: &str = "pet";

/// A clickable rectangle in CSS pixels, relative to the overlay window.
#[derive(Deserialize, Clone, Copy, Debug)]
struct Rect {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

#[derive(Default)]
struct Hit {
    rects: Mutex<Vec<Rect>>,
    /// While dragging, stay interactive even if the cursor leaves the rects.
    capture: AtomicBool,
}

// ---------------------------------------------------------------- commands

#[tauri::command]
fn set_hit_rects(state: tauri::State<'_, Hit>, rects: Vec<Rect>) {
    *state.rects.lock().unwrap() = rects;
}

#[tauri::command]
fn set_capture(state: tauri::State<'_, Hit>, on: bool) {
    state.capture.store(on, Ordering::Relaxed);
}

#[tauri::command]
fn show_overlay(app: AppHandle) {
    if let Some(win) = app.get_webview_window(WINDOW) {
        fit_to_monitor(&win);
        let _ = win.show();
    }
}

#[tauri::command]
fn hide_overlay(app: AppHandle, state: tauri::State<'_, Hit>) {
    state.rects.lock().unwrap().clear();
    state.capture.store(false, Ordering::Relaxed);
    if let Some(win) = app.get_webview_window(WINDOW) {
        let _ = win.hide();
    }
}

/// Generic HTTP GET so plugins can read feeds / APIs / pages without browser CORS limits.
#[tauri::command]
async fn http_get(url: String) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("desktop-pet/0.1")
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;
    client
        .get(&url)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .text()
        .await
        .map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- helpers

/// Cover the primary monitor with the transparent overlay.
/// Height is 1px short so Windows never treats it as an exclusive-fullscreen app (which can hide the taskbar).
fn fit_to_monitor(win: &WebviewWindow) {
    if let Ok(Some(m)) = win.primary_monitor() {
        let pos = m.position();
        let size = m.size();
        let _ = win.set_position(PhysicalPosition::new(pos.x, pos.y));
        let _ = win.set_size(PhysicalSize::new(size.width, size.height.saturating_sub(1)));
    }
}

fn toggle(app: &AppHandle) {
    if let Some(win) = app.get_webview_window(WINDOW) {
        if win.is_visible().unwrap_or(false) {
            let _ = app.emit("pet:dismiss", ());
        } else {
            fit_to_monitor(&win);
            let _ = win.show();
            let _ = app.emit("pet:summon", ());
        }
    }
}

/// The overlay is click-through by default. Poll the cursor and only accept clicks while it is over
/// the penguin or his speech bubble. Also streams the cursor position so his eyes can follow it.
fn start_hit_testing(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_interactive: Option<bool> = None;
        let mut last_cursor = (f64::MIN, f64::MIN);
        let mut last_emit = Instant::now();
        loop {
            std::thread::sleep(Duration::from_millis(16));
            let Some(win) = app.get_webview_window(WINDOW) else { continue };
            if !win.is_visible().unwrap_or(false) {
                last_interactive = None;
                continue;
            }
            let hit = app.state::<Hit>();

            let cursor = match (win.cursor_position(), win.outer_position(), win.scale_factor()) {
                (Ok(c), Ok(p), Ok(s)) if s > 0.0 => Some(((c.x - p.x as f64) / s, (c.y - p.y as f64) / s)),
                _ => None,
            };

            let interactive = if hit.capture.load(Ordering::Relaxed) {
                true
            } else if let Some((cx, cy)) = cursor {
                hit.rects
                    .lock()
                    .unwrap()
                    .iter()
                    .any(|r| cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h)
            } else {
                false
            };

            if last_interactive != Some(interactive) {
                let _ = win.set_ignore_cursor_events(!interactive);
                last_interactive = Some(interactive);
            }

            if let Some((cx, cy)) = cursor {
                let moved = (cx - last_cursor.0).abs() + (cy - last_cursor.1).abs() > 2.0;
                if moved && last_emit.elapsed() >= Duration::from_millis(50) {
                    let _ = app.emit("pet:cursor", (cx, cy));
                    last_cursor = (cx, cy);
                    last_emit = Instant::now();
                }
            }
        }
    });
}

fn build_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle_i = MenuItem::with_id(app, "toggle", "Show / hide penguin", true, None::<&str>)?;
    let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle_i, &quit_i])?;
    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Desktop Pet (Ctrl+Alt+P)")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle" => toggle(app),
            "quit" => app.exit(0),
            _ => {}
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

// ---------------------------------------------------------------- entry

pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed
                        && shortcut.matches(Modifiers::CONTROL | Modifiers::ALT, Code::KeyP)
                    {
                        toggle(app);
                    }
                })
                .build(),
        )
        .manage(Hit::default())
        .invoke_handler(tauri::generate_handler![
            set_hit_rects,
            set_capture,
            show_overlay,
            hide_overlay,
            http_get
        ])
        .setup(|app| {
            let hotkey = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyP);
            if let Err(e) = app.global_shortcut().register(hotkey) {
                eprintln!("Could not register Ctrl+Alt+P (already used by another app?): {e}");
            }
            build_tray(app.handle())?;
            start_hit_testing(app.handle().clone());

            // In dev builds, show the penguin automatically so you see something right away.
            #[cfg(debug_assertions)]
            {
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(1500));
                    toggle(&handle);
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Desktop Pet");
}
