import test from 'node:test';
import assert from 'node:assert/strict';
import {
  abilityPreview,
  abilityTarget,
  attackPreview,
  clippedReach,
} from '../src/games/karczmageddon/shared/abilities/ability-aim.mjs';
import { KITS, FIGHTERS } from '../src/games/karczmageddon/shared/index.ts';
import { ARENA } from '../src/games/karczmageddon/shared/world/map.mjs';
const player = (character) => ({ character, x: -4, z: -6.5, aimX: 1, aimZ: 0 });
const input = { aimX: 1, aimZ: 0, targetX: 50, targetZ: -6.5 };
test('every E/Q has a real footprint or reach, using shared kit dimensions', () => {
  for (const character of Object.keys(KITS))
    for (const kind of ['skill', 'ult']) {
      const p = player(character),
        result = abilityPreview(p, input, kind);
      assert.ok(result.area || result.lane || result.cone, `${character}/${kind}`);
      for (const area of [result.area, result.range, result.cone].filter(Boolean))
        assert.ok(Number.isFinite(area.radius) && area.radius > 0);
    }
  const p = player('krecik'),
    charge = abilityPreview(p, input, 'skill');
  assert.ok(
    charge.lane.to.x > p.x + 8,
    'Charge should preview actual speed × duration, not its unrelated leap cast range',
  );
  assert.equal(charge.area.radius, KITS.krecik.stompRadius);
  assert.equal(charge.lane.width, ARENA.playerRadius * 2);
  const stopping = abilityPreview({ ...p, charge: {} }, input, 'skill');
  assert.equal(stopping.lane, undefined);
  assert.equal(stopping.area.x, p.x);
  const leap = abilityPreview(p, input, 'ult');
  assert.equal(leap.range.radius, KITS.krecik.range);
  assert.equal(leap.area.radius, KITS.krecik.slamRadius);
  assert.equal(abilityPreview(player('fox'), input, 'ult').area.radius, KITS.fox.allyRange);
  assert.equal(
    abilityPreview(player('gypsy-king'), input, 'skill').area.radius,
    0.9,
    'Trail is a footprint, not a fictional 6-unit targeted skill',
  );
  const cone = abilityPreview(player('gypsy-king'), input, 'ult').cone;
  assert.equal(cone.arc, KITS['gypsy-king'].cone);
  assert.equal(cone.radius, KITS['gypsy-king'].range);
  const echo = abilityPreview(player('janosik'), input, 'ult');
  assert.ok(echo.lane);
  assert.equal(echo.cone.radius, FIGHTERS.janosik.attack.range + ARENA.playerRadius);
});
test('previews respect cover, target clamping, current aim and melee/fist state without exposing actors', () => {
  const p = { ...player('krecik'), x: 0, z: 4, aimX: 0, aimZ: -1 };
  const blocked = abilityPreview(p, { aimX: 0, aimZ: -1 }, 'skill');
  assert.ok(blocked.lane.to.z > 1.2, 'Charge ends at the well, not behind it');
  const turned = abilityPreview({ ...p, z: -6.5 }, { aimX: 1, aimZ: 0 }, 'skill');
  assert.ok(turned.lane.to.x > 8, 'Preview follows the current command immediately');
  assert.ok(clippedReach(p, Math.PI, 10) < 3);
  const target = abilityTarget(player('fox'), input, KITS.fox.range);
  assert.equal(target.x, 4);
  assert.equal(target.z, -6.5);
  const invalid = abilityPreview(
    { ...player('janosik'), x: 0, z: 4 },
    { targetX: 0, targetZ: -4, aimX: 0, aimZ: -1 },
    'skill',
  );
  assert.equal(invalid.color, '#ff806b');
  const hammer = attackPreview(player('krecik'), input);
  assert.equal(hammer.area, undefined);
  assert.equal(hammer.range, undefined);
  assert.ok(hammer.cone);
  assert.equal(hammer.lane, undefined);
  const fist = attackPreview({ ...player('janosik'), axeAway: true }, input);
  assert.equal(fist.cone.radius, 1.35 + ARENA.playerRadius);
  const bottle = attackPreview(player('fox'), { ...input, targetX: -2 });
  assert.equal(bottle.area.x, -2);
  assert.equal(bottle.area.radius, 1.35);
});
