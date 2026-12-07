import type { PetPlugin } from '../core/plugin';

/**
 * Auto-discovery: every folder in src/plugins/<name>/index.ts that default-exports definePlugin({...})
 * is loaded at startup. To add a feature, drop in a folder. No other file needs editing.
 */
const modules = import.meta.glob<{ default: PetPlugin }>('./*/index.ts', { eager: true });
export const plugins: PetPlugin[] = Object.values(modules).map((m) => m.default);
