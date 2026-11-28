// The daily boss's shots (tools/headless/zone-shots.mjs runs them, with its helpers): the challenge stone by Hope's
// board with its board shown (F), and a fight in her arena over the sea.
//   URL=http://127.0.0.1:8141/ node tools/headless/zone-shots.mjs <folder> high daily
export const DAILY_SHOTS = [
  // by the stone, the board's talk on the screen (her level and gear made enough for the first two bosses)
  ['daily-stone', () => {
    const g = window.game, s = g.sim, S = s.world.dailyStone, far = 16;
    s.hero.lvl = 16;
    s.loot.worn = s.loot.worn.map((_, slot) => ({ slot, tier: 3, lv: 16, v: 4, af: [] }));
    s.loot.sum();
    window.__at(S.x + Math.sin(S.yaw - 0.35) * far, S.z + Math.cos(S.yaw - 0.35) * far, S.yaw - 0.35 + Math.PI + 0.25, 0.18, 3);
    s.daily.use(); // (as her F by it: the board's talk)
  }],
  // in her arena: the boss of the day, the bar over the screen
  ['daily-arena', () => {
    const g = window.game, s = g.sim, S = s.world.dailyStone;
    window.__hold = null;
    s.hero.lvl = Math.max(s.hero.lvl, 16);
    s.loot.worn = s.loot.worn.map((_, slot) => ({ slot, tier: 3, lv: 16, v: 4, af: [] }));
    s.loot.sum();
    Object.assign(s.hero, { x: S.x + Math.sin(S.yaw) * 2.2, z: S.z + Math.cos(S.yaw) * 2.2, y: S.y });
    s.daily.start('yeti');
    g.cam.yaw = s.hero.yaw;
    g.cam.pitch = 0.16;
    s.hero.safe = 1e9;
  }],
];
