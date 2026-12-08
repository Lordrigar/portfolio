import { FIGHTERS, KITS, POISON } from '../../shared/index.ts';
const seconds = (ms) => `${Number((ms / 1000).toFixed(2))}s`;
const units = (n) => `${n} units`;
export function characterStats(id) {
  const f = FIGHTERS[id],
    k = KITS[id];
  const attack = [
    `${f.attack.damage} ${id === 'fox' ? 'impact ' : ''}damage`,
    `${seconds(f.attack.cooldown)} between attacks`,
    `${units(f.attack.range)} reach`,
  ];
  if (id === 'fox')
    return {
      attack: [
        ...attack,
        `${POISON.dps} poison damage/s`,
        `${POISON.slow * 100}% slow`,
        `${seconds(POISON.lifetime)} puddle`,
        `${units(POISON.radius)} puddle radius`,
        `${seconds(POISON.linger)} poison linger`,
      ],
      skill: [
        `${k.heal} HP healed per ally`,
        '0 damage',
        `${units(k.range)} throw`,
        `${units(k.healRadius)} heal radius`,
      ],
      ultimate: [
        `${k.shield} self shield`,
        `${k.allyShield} ally shield`,
        `${seconds(k.duration)} duration`,
        `${units(k.allyRange)} ally radius`,
        '0 damage',
      ],
    };
  if (id === 'krecik')
    return {
      attack,
      skill: [
        `${k.contactDamage} contact damage per enemy`,
        `${k.stomp} stomp damage`,
        `${k.reduction * 100}% damage reduction`,
        `${seconds(k.chargeMs)} rush`,
        `${units(k.stompRadius)} stomp radius`,
      ],
      ultimate: [
        `${k.slam} area damage`,
        `${units(k.range)} leap`,
        `${units(k.slamRadius)} impact radius`,
        `${seconds(k.flightMs)} airtime`,
      ],
    };
  if (id === 'janosik')
    return {
      attack: [
        ...attack,
        `${k.fistDamage} fist damage`,
        `${seconds(k.fistCooldown)} between punches`,
        `${units(k.fistRange)} fist reach`,
      ],
      skill: [
        `${k.throwDamage} outward damage`,
        `${k.impactDamage} impact area damage`,
        `${k.returnDamage} return damage`,
        `${units(k.range)} throw`,
        `${units(k.impactRadius)} impact radius`,
      ],
      ultimate: [
        `+${k.echoDamage} damage per shockwave`,
        `${k.echoSwings} empowered swings`,
        `${seconds(k.duration)} use window`,
        `${units(k.echoRange)} wave reach`,
        `${f.attack.damage + k.echoDamage} damage if axe + wave both hit`,
      ],
    };
  return {
    attack,
    skill: [
      `${k.trailDps} poison damage/s`,
      `${seconds(k.duration)} trail emission`,
      `${seconds(k.trailMs)} per mist patch`,
      `${units(k.mistRadius)} mist radius`,
      `${seconds(k.buildupMs)} exposure to slow`,
      `${POISON.slow * 100}% slow`,
      `${seconds(k.slowMs)} slow after exposure`,
      `${seconds(POISON.linger)} poison linger`,
    ],
    ultimate: [
      `${seconds(k.stunMs)} hard stun`,
      `${seconds(k.windupMs)} wind-up`,
      `${units(k.range)} reach`,
      `${k.cone}° cone`,
      '0 damage',
    ],
  };
}
