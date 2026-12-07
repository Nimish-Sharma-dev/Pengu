import { definePlugin, SettingField } from '../../core/plugin';
import { inTimeRange } from '../../core/util';

interface Item { id: string; label: string; message: string; everyMin: number; enabled: boolean; from: string; to: string; anim: string }

const DEFAULTS: Item[] = [
  { id: 'water', label: 'Water', message: 'Time for some water!', everyMin: 60, enabled: true, from: '09:00', to: '22:00', anim: 'hop' },
  { id: 'stretch', label: 'Stretch', message: 'Stand up and stretch a bit.', everyMin: 90, enabled: true, from: '09:00', to: '22:00', anim: 'stretch' },
  { id: 'eyes', label: 'Eye break', message: 'Look 20 feet away for 20 seconds.', everyMin: 20, enabled: false, from: '09:00', to: '22:00', anim: 'look-around' },
];

const itemSchema: SettingField[] = [
  { key: 'label', label: 'Name', type: 'text', default: '' },
  { key: 'message', label: 'Message', type: 'text', default: '' },
  { key: 'everyMin', label: 'Every (minutes)', type: 'number', default: 60, min: 1, max: 600 },
  { key: 'enabled', label: 'On', type: 'toggle', default: true },
  { key: 'from', label: 'Active from', type: 'text', default: '09:00' },
  { key: 'to', label: 'Active until', type: 'text', default: '22:00' },
  { key: 'anim', label: 'Animation', type: 'select', default: 'hop', options: ['none', 'hop', 'stretch', 'wave', 'look-around', 'dance'] },
];

export default definePlugin({
  id: 'reminders',
  name: 'Reminders',
  description: 'Recurring nudges (water, stretch, eye breaks...) with Done / Later buttons.',
  settings: [
    { key: 'wake', label: 'Show the pet even if he is hidden', type: 'toggle', default: true },
    { key: 'items', label: 'Reminders', type: 'list', default: DEFAULTS as unknown as Record<string, unknown>[], itemSchema },
  ],
  setup(ctx) {
    const due = new Map<string, number>();
    const schedule = (it: Item, minutes = it.everyMin) => due.set(it.id, Date.now() + minutes * 60_000);

    const fire = (it: Item) => {
      ctx.say({
        text: it.message, priority: 'urgent', wake: ctx.settings.get<boolean>('wake'),
        anim: it.anim !== 'none' ? it.anim : undefined,
        buttons: [{ label: 'Done', value: 'done' }, { label: 'Later', value: 'later' }],
        onChoice: (v) => {
          if (v === 'later') { schedule(it, 10); return; }
          ctx.pet.play('happy', { force: true });
          ctx.emit('reminder:done', { id: it.id });
        },
      });
    };

    const check = () => {
      const items = ctx.settings.get<Item[]>('items');
      for (const it of items) {
        if (!it.enabled) { due.delete(it.id); continue; }
        if (!due.has(it.id)) { schedule(it); continue; }
        if (Date.now() < due.get(it.id)! || !inTimeRange(it.from, it.to)) continue;
        schedule(it);
        fire(it);
      }
    };
    ctx.every(15_000, check);
  },
});
