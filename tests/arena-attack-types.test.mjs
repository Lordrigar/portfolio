import assert from 'node:assert/strict';
import test from 'node:test';
import {
  meleeAttack,
  projectileAttack,
  targetedThrowAttack,
} from '../src/games/karczmageddon/shared/attacks/factories.mjs';
import { ConfiguredCharacter } from '../src/games/karczmageddon/shared/characters/index.ts';
import { FIGHTERS, DT } from '../src/games/karczmageddon/shared/index.ts';
import { primaryStats } from '../src/games/karczmageddon/shared/attacks/primary-aim.mjs';
import { attackPreview } from '../src/games/karczmageddon/shared/abilities/ability-aim.mjs';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';

// A new identity uses existing artwork with different mechanics: no character
// branches, networking changes or asset generation are needed for these tests.
const actor = (id, team = 0, x = 0) => ({
  id,
  character: 'test-fighter',
  team,
  x,
  z: -11,
  aimX: 1,
  aimZ: 0,
  alive: true,
  connected: true,
  hp: 100,
  maxHp: 100,
  input: { attack: false, fireSeq: 0 },
});
function configured(attack, run) {
  FIGHTERS['test-fighter'] = new ConfiguredCharacter({
    ...FIGHTERS.fox,
    id: 'test-fighter',
    name: 'Test',
    attack,
  });
  try {
    run();
  } finally {
    delete FIGHTERS['test-fighter'];
  }
}
function fire(p) {
  p.input = { fireSeq: 1, fireAimX: 1, fireAimZ: 0, fireTargetX: 2, fireTargetZ: -11 };
}

test('new identities reuse targeted throws independently of projectile artwork, including preview and server landing', () => {
  configured(
    targetedThrowAttack({
      kind: 'coin',
      animations: ['CustomThrow'],
      damage: 7,
      speed: 10,
      range: 6,
      cooldown: 800,
      impact: { type: 'poisonPuddle', radius: 2, lifetime: 1500 },
    }),
    () => {
      const p = actor('new'),
        w = { players: [p] };
      fire(p);
      const preview = attackPreview(p, { aimX: 1, aimZ: 0, targetX: 2, targetZ: -11 });
      assert.equal(preview.area.x, 2);
      assert.equal(preview.area.radius, 2);
      stepCombat(w, DT, 1000);
      assert.equal(p.attackName, 'CustomThrow');
      for (let i = 1; i < 10; i++) stepCombat(w, DT, 1000 + i * DT * 1000);
      assert.equal(p.attackSeq, 1);
      assert.ok(Math.abs(w.zones[0].x - 2) < 1e-6);
      assert.equal(w.zones[0].radius, 2);
      assert.ok(w.zones[0].expiresAt < 3000);
    },
  );
});
test('directional projectiles keep maximum reach even with bottle artwork and a nearer target', () => {
  configured(
    projectileAttack({
      kind: 'bottle',
      animations: ['Shoot'],
      damage: 9,
      speed: 10,
      range: 6,
      cooldown: 800,
    }),
    () => {
      const p = actor('new'),
        w = { players: [p] };
      fire(p);
      assert.equal(
        attackPreview(p, { aimX: 1, aimZ: 0, targetX: 2, targetZ: -11 }).area,
        undefined,
      );
      stepCombat(w, DT, 1000);
      assert.ok(Math.abs(w.projectiles[0].remaining - (6 - 10 * DT)) < 1e-6);
      for (let i = 1; i < 25; i++) stepCombat(w, DT, 1000 + i * DT * 1000);
      assert.equal(w.zones.length, 0);
      assert.equal(p.attackSeq, 1);
    },
  );
});
test('melee definitions reuse cone hits, alternate state, alternating animations and charged piercing modifiers', () => {
  const fists = meleeAttack({ animations: ['Punch'], damage: 3, range: 1, arc: 90, cooldown: 100 });
  configured(
    meleeAttack({
      animations: ['SwingA', 'SwingB'],
      damage: 10,
      range: 2,
      arc: 90,
      cooldown: 100,
      alternate: { when: 'unarmed', attack: fists },
      empowered: {
        charges: 'bonusSwings',
        animations: ['PoweredSwing'],
        projectile: { kind: 'coin', speed: 10, range: 6, damage: 5, piercing: true },
      },
    }),
    () => {
      const p = actor('new'),
        front = actor('front', 1, 1.5),
        back = actor('back', 1, -1.5),
        w = { players: [p, front, back] };
      fire(p);
      stepCombat(w, DT, 1000);
      assert.equal(front.hp, 90);
      assert.equal(back.hp, 100);
      assert.equal(p.attackName, 'SwingA');
      p.input.fireSeq++;
      stepCombat(w, DT, 1200);
      assert.equal(p.attackName, 'SwingB');
      p.unarmed = true;
      assert.equal(primaryStats(p), fists);
      p.input.fireSeq++;
      stepCombat(w, DT, 1400);
      assert.equal(p.attackName, 'Punch');
      assert.equal(front.hp, 80);
      p.unarmed = false;
      p.bonusSwings = 1;
      p.input.fireSeq++;
      stepCombat(w, DT, 1600);
      assert.equal(p.attackName, 'PoweredSwing');
      assert.equal(p.bonusSwings, 0);
      assert.equal(w.projectiles[0].piercing, true);
      for (let i = 1; i < 8; i++) stepCombat(w, DT, 1600 + i * DT * 1000);
      assert.equal(front.hp, 65);
      assert.equal(back.hp, 100);
      assert.equal(w.projectiles[0].hitIds.length, 1);
    },
  );
});
