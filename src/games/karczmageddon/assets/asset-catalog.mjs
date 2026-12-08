const base = '/games/karczmageddon/models';
const sharedClips = [
  'Idle',
  'RunForward',
  'RunBackward',
  'StrafeLeft',
  'StrafeRight',
  'HitReact',
  'Stunned',
  'Knockout',
];
const character = (id, label, role, actions, props, review) => ({
  id,
  label,
  role,
  kind: 'character',
  owner: id,
  url: `${base}/characters/${id}/character.glb`,
  requiredClips: [...sharedClips, ...actions],
  props,
  review,
});
const prop = (id, label, owner, filename) => ({
  id,
  label,
  owner,
  kind: 'prop',
  url: `${base}/weapons/${owner}/${filename}`,
});

export const characters = [
  character(
    'fox',
    'Fox',
    'Support',
    ['AttackBottle', 'SkillToast', 'UltimateDrink', 'EmpoweredIdle', 'UltimateEnd'],
    ['bottle', 'restorative'],
    'Check bottle grip, heal/drink poses and the transformation stance. Fox v2 retains the same final skeleton across its 13 clips.',
  ),
  character(
    'krecik',
    'Krecik',
    'Tank',
    [
      'AttackHammer',
      'ChargeStart',
      'ChargeLoop',
      'ChargeStopStomp',
      'UltimateTakeoff',
      'UltimateAir',
      'UltimateLand',
    ],
    ['hammer'],
    'Forward hammer grip and arm poses keep the swing ahead of the body. ChargeStopStomp is an early bracing pose that still needs a more readable foot stomp. Leap height is supplied by gameplay code.',
  ),
  character(
    'janosik',
    'Janosik',
    'DPS',
    [
      'AttackAxeA',
      'AttackAxeB',
      'SkillThrow',
      'AttackFist',
      'CatchAxe',
      'UltimateActivate',
      'AttackEcho',
    ],
    ['ciupaga'],
    'Forward axe grip and arm poses keep the swings clear of the face and torso. Five extra Unarmed clips support the period when the axe is away; those and AttackFist hide the held axe in this inspector.',
  ),
  character(
    'gypsy-king',
    'Gypsy King',
    'Crowd control',
    ['AttackCoin', 'SkillMistStart', 'UltimateWindup', 'UltimateLecture'],
    ['coin'],
    'Check the short cape, crown and lecture gestures. Poison mist, the lecture cone and stun indicators are runtime effects.',
  ),
];
export const assets = [
  ...characters,
  prop('bottle', 'Bottle', 'fox', 'fox-bottle.glb'),
  prop('restorative', 'Restorative bottle', 'fox', 'fox-restorative-bottle.glb'),
  prop('hammer', 'Barbell hammer', 'krecik', 'krecik-barbell-hammer.glb'),
  prop('ciupaga', 'Ciupaga', 'janosik', 'janosik-ciupaga.glb'),
  prop('coin', 'Gold coin', 'gypsy-king', 'king-coin.glb'),
];
export const defaultProp = (owner, clip) => {
  if (clip === 'RestPose') return null;
  if (owner === 'fox') return clip === 'SkillToast' ? 'restorative' : 'bottle';
  if (owner === 'janosik' && (clip.startsWith('Unarmed') || clip === 'AttackFist')) return null;
  return characters.find((item) => item.id === owner)?.props[0] ?? null;
};
