import { definePlugin } from '../../core/plugin';
import { pick } from '../../core/util';

export default definePlugin({
  id: 'greeter',
  name: 'Greeter',
  description: 'Says hello when you summon him and reacts to rough handling.',
  settings: [
    { key: 'greet', label: 'Greet me when summoned', type: 'toggle', default: true },
    { key: 'react', label: 'React to poking and shaking', type: 'toggle', default: true },
  ],
  setup(ctx) {
    ctx.on('pet:summon', () => {
      if (!ctx.settings.get('greet')) return;
      const h = new Date().getHours();
      const lines =
        h < 5 ? ['Still up?', 'Late night, huh.'] :
        h < 12 ? ['Good morning!', 'Morning! Ready?'] :
        h < 18 ? ['Hi again!', 'Hello there!'] :
        ['Good evening!', 'Evening!'];
      ctx.say({ text: pick(lines), priority: 'urgent', ttl: 2500 });
    });
    ctx.on('pet:poke', ({ count }: { count: number }) => {
      if (ctx.settings.get('react') && count >= 4) ctx.say({ text: 'Hey! Quit poking!', priority: 'low' });
    });
    ctx.on('pet:shaken', () => {
      if (ctx.settings.get('react')) ctx.say({ text: 'Whoa... dizzy...', priority: 'low' });
    });
  },
});
