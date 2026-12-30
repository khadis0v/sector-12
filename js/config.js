export const CFG = Object.freeze({
  maxFrame: .1, step: 1/120, half: 21, radius: .34, eye: 1.59, height: 1.81,
  walk: 4, sprint: 5.7, sprintRise: .3, sprintFall: .15,
  jump: 7.45, gravity: 20, sensitivity: .00205,
  lives: 3, hp: 100, mag: 30, reload: 1.5, shot: 1/8, marks: 50,
  botRadius: .44, botHp: 3, botDamageScale: .75, headMultiplier: 3, warning: .2, warningJitter: .08,
  botCount: 5, botRespawn: 1.25, ghost: 2,
  points: Object.freeze({body: 50, head: 100, sidearmBody: 75, sidearmHead: 150, grenade: 75}),
  punchRange: 1.5, punchWindup: .6, punchRecovery: .8,
  crateHeight: 1.25, woodRetention: .65,
  respawn: 1.5, finalHold: .5, protection: 1.6, recordKey: 'sector12.best.v1'
});
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function random(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}
