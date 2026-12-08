import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTERS, DT, neutralInput } from '../src/games/karczmageddon/shared/index.ts';
import {
  BaseCharacter,
  ConfiguredCharacter,
} from '../src/games/karczmageddon/shared/characters/index.ts';
import { HealingThrowAbility } from '../src/games/karczmageddon/shared/abilities/index.ts';
import { BaseAbility } from '../src/games/karczmageddon/shared/abilities/BaseAbility.ts';
import {
  BaseAttack,
  ProjectileAttack,
  TargetedThrowAttack,
} from '../src/games/karczmageddon/shared/attacks/index.ts';
import { movePlayer } from '../src/games/karczmageddon/shared/physics/movement.mjs';
import { resetCombatant } from '../src/games/karczmageddon/shared/match/rounds.mjs';
import { hitPlayer } from '../src/games/karczmageddon/shared/combat/health.ts';
import { stepCombat } from '../src/games/karczmageddon/shared/combat/combat.mjs';
import { abilityPreview } from '../src/games/karczmageddon/shared/abilities/ability-aim.mjs';
import { abilityReady } from '../src/games/karczmageddon/client/input/ability-input.mjs';
const actor = (id = 'a', character = 'prototype') => ({
  id,
  character,
  team: 0,
  connected: true,
  ultCharge: 0,
});
function registered(character, fn) {
  FIGHTERS.prototype = character;
  try {
    fn();
  } finally {
    delete FIGHTERS.prototype;
  }
}
const definition = (extra) =>
  new ConfiguredCharacter({ ...FIGHTERS.fox, id: 'prototype', name: 'Prototype', ...extra });

test('characters inherit base movement/reset; state and ultimate carry are per actor, not shared definitions', () => {
  const character = definition({ speed: 7, maxHp: 180 });
  assert.ok(character instanceof BaseCharacter);
  assert.ok(character.attack instanceof BaseAttack);
  assert.ok(character.attack instanceof ProjectileAttack);
  assert.ok(character.attack instanceof TargetedThrowAttack);
  registered(character, () => {
    const a = actor(),
      b = actor('b');
    resetCombatant(a);
    resetCombatant(b);
    a.ultCharge = 37;
    a.x = b.x = -7;
    a.z = b.z = 0;
    movePlayer(a, { ...neutralInput(), moveX: 1 }, DT, 1000);
    assert.ok(Math.abs(a.x - (-7 + 7 * DT)) < 1e-8);
    assert.equal(b.x, -7);
    a.hp = 1;
    a.shield = 50;
    a.charge = {};
    a.axeAway = true;
    resetCombatant(a);
    assert.equal(a.hp, 180);
    assert.equal(a.shield, 0);
    assert.equal(a.charge, null);
    assert.equal(a.axeAway, false);
    assert.equal(a.ultCharge, 37);
    assert.equal(b.ultCharge, 0);
    a.poisonSources.set('poison', 9999);
    assert.equal(b.poisonSources.size, 0);
  });
});
test('every existing ability can be composed onto another character identity with shared readiness, preview and server lifecycle', () => {
  const checks = {
    healingThrow: (w, p) => assert.equal(p.hp, 100),
    shieldAura: (w, p) => assert.equal(p.shield, 45),
    charge: (w, p) => assert.ok(p.charge),
    leapSlam: (w, p) => assert.ok(p.leap),
    returningWeapon: (w, p) => assert.equal(w.axeThrows.length, 1),
    empoweredAttacks: (w, p) => assert.equal(p.echoSwings, 3),
    poisonTrail: (w, p) => assert.equal(w.zones[0].kind, 'mist'),
    coneStun: (w, p) => assert.ok(p.lecture),
  };
  for (const source of Object.values(FIGHTERS))
    for (const slot of ['skill', 'ult']) {
      const ability = source.abilities[slot];
      assert.ok(ability instanceof BaseAbility);
      registered(definition({ abilities: { ...FIGHTERS.fox.abilities, [slot]: ability } }), () => {
        const p = actor();
        resetCombatant(p);
        p.x = -6.5;
        p.z = 0;
        p.hp = 70;
        p.ultCharge = 1000;
        const input = {
          ...neutralInput(),
          targetX: ability.type === 'healingThrow' ? p.x : -4,
          targetZ: 0,
          aimX: 1,
          aimZ: 0,
        };
        assert.equal(abilityReady(p, slot, 1000), true);
        assert.ok(abilityPreview(p, input, slot).color);
        p.input = { ...input, [slot === 'skill' ? 'skillSeq' : 'ultSeq']: 1 };
        const w = { players: [p] };
        stepCombat(w, DT, 1000);
        checks[ability.type](w, p);
        const b = actor('other');
        resetCombatant(b);
        assert.equal(b.echoSwings, 0);
        assert.equal(b.charge, null);
        assert.equal(b.leap, null);
        assert.equal(b.lecture, null);
        assert.equal(b.trailUntil, 0);
      });
    }
});
test('a new ability subclass plugs into casts, readiness, updates, expiry, reset, interruption and damage without engine edits', () => {
  class PracticeBuff extends BaseAbility {
    type = 'practiceBuff';
    cast({ actor: p, now }) {
      p.buffUntil = now + 1000;
    }
    update({ actor: p }) {
      if (p.buffUntil) p.buffTicks = (p.buffTicks ?? 0) + 1;
    }
    expire({ actor: p, now }) {
      if (p.buffUntil <= now) p.buffUntil = 0;
    }
    reset(p) {
      p.buffUntil = p.buffTicks = 0;
    }
    interrupt({ actor: p }) {
      p.buffUntil = 0;
    }
    damageMultiplier(p) {
      return p.buffUntil ? 0.5 : 1;
    }
    snapshot(p) {
      return { buffUntil: p.buffUntil };
    }
    preview(p) {
      return { yaw: 0, color: '#fff', area: { x: p.x, z: p.z, radius: 2 } };
    }
  }
  const buff = new PracticeBuff({ cooldown: 3000 });
  registered(definition({ abilities: { ...FIGHTERS.fox.abilities, skill: buff } }), () => {
    const p = actor();
    resetCombatant(p);
    p.input = { ...neutralInput(), skillSeq: 1 };
    const w = { players: [p] };
    stepCombat(w, DT, 1000);
    assert.equal(p.buffUntil, 2000);
    assert.equal(p.buffTicks, 1);
    assert.equal(FIGHTERS.prototype.snapshotAbilities(p).buffUntil, 2000);
    assert.equal(abilityReady(p, 'skill', 1100), false);
    hitPlayer(w, p, 20, 'enemy', 1100);
    assert.equal(p.hp, 90);
    stepCombat(w, DT, 1500);
    assert.equal(p.buffTicks, 2);
    stepCombat(w, DT, 2000);
    assert.equal(p.buffUntil, 0);
    p.input.skillSeq = 2;
    stepCombat(w, DT, 4100);
    assert.equal(p.buffUntil, 5100);
    p.stunUntil = 6000;
    stepCombat(w, DT, 4200);
    assert.equal(p.buffUntil, 0);
    resetCombatant(p);
    assert.equal(p.buffTicks, 0);
  });
});

test('ability presentation can change animation, projectile artwork and icon without changing healing mechanics', () => {
  const ability = new HealingThrowAbility(
    { range: 6, cooldown: 1000, heal: 20, healRadius: 2 },
    { animations: { SkillToast: 'CastPotion' }, projectileKind: 'coin', icon: 'shieldAura' },
  );
  registered(definition({ abilities: { ...FIGHTERS.fox.abilities, skill: ability } }), () => {
    const p = actor();
    resetCombatant(p);
    p.x = -6.5;
    p.z = 0;
    p.input = { ...neutralInput(), skillSeq: 1, targetX: -4, targetZ: 0 };
    const w = { players: [p] };
    stepCombat(w, DT, 1000);
    assert.equal(p.actionName, 'CastPotion');
    assert.equal(ability.icon, 'shieldAura');
    assert.equal(w.projectiles[0].kind, 'coin');
    assert.equal(w.projectiles[0].healing.heal, 20);
  });
});
