import { MeleeAttack, ProjectileAttack, TargetedThrowAttack } from './core/Attack.ts';
import { ConfiguredCharacter } from './core/Character.ts';
import { HealingThrowAbility, ShieldAuraAbility } from './abilities/support.ts';
import { ChargeAbility, LeapSlamAbility } from './abilities/mobility.ts';
import { ReturningWeaponAbility, EmpoweredAttacksAbility } from './abilities/projectiles.ts';
import { PoisonTrailAbility, ConeStunAbility } from './abilities/control.ts';
import { POISON } from './balance.mjs';
export const KITS = {
  fox: { skill: 'Na Zdrowie!', ultimate: 'Liquid Courage', cooldown: 9000, range: 8, heal: 30, healRadius: 1.8, shield: 45, allyShield: 25, allyRange: 3.5, duration: 6000 },
  krecik: { skill: 'Bulking Through', ultimate: 'Heavy Landing', cooldown: 10000, range: 7, chargeSpeed: 13, chargeMs: 650, contactDamage: 8, reduction: 0.5, stomp: 12, stompRadius: 2, slam: 40, slamRadius: 3, flightMs: 650 },
  janosik: { skill: 'Returning Ciupaga', ultimate: 'Mountain Echo', cooldown: 8000, range: 8, throwDamage: 22, returnDamage: 18, impactDamage: 8, impactRadius: 1, fistDamage: 10, fistRange: 1.35, fistCooldown: 480, echoSwings: 3, echoDamage: 16, echoRange: 8, duration: 10000 },
  'gypsy-king': { skill: 'Royal Presence', ultimate: 'History Lecture', cooldown: 11000, range: 6, duration: 4500, trailMs: 2200, trailDps: 7, mistRadius: .9, slowMs: 400, buildupMs: 700, stunMs: 2000, windupMs: 500, cone: 75 },
};
export const FIGHTERS = {
  fox: new ConfiguredCharacter({
    id:'fox', name:'Fox', role:'Support', speed:4.8, maxHp:100,
    abilities:{skill:new HealingThrowAbility(KITS.fox),ult:new ShieldAuraAbility(KITS.fox)},
    presentation:{extraProp:'restorative',extraPropAction:'SkillToast',empoweredIdle:'EmpoweredIdle',empoweredScale:1.12},
    attack:new TargetedThrowAttack({
      kind:'bottle', animations:['AttackBottle'], cooldown:750, range:8.5, speed:11, damage:12,
      impact:{type:'poisonPuddle',radius:POISON.radius,lifetime:POISON.lifetime},
    }),
  }),
  krecik: new ConfiguredCharacter({
    id:'krecik', name:'Krecik', role:'Tank', speed:4.2, maxHp:145,
    abilities:{skill:new ChargeAbility(KITS.krecik),ult:new LeapSlamAbility(KITS.krecik)},
    attack:new MeleeAttack({animations:['AttackHammer'],cooldown:900,range:2.2,arc:100,damage:25}),
  }),
  janosik: new ConfiguredCharacter({
    id:'janosik', name:'Janosik', role:'DPS', speed:5, maxHp:105,
    abilities:{
      skill:new ReturningWeaponAbility(KITS.janosik),
      ult:new EmpoweredAttacksAbility({...KITS.janosik,meleeRange:2.3,meleeArc:90}),
    },
    presentation:{hiddenWeaponState:'axeAway',locomotionPrefix:'Unarmed'},
    attack:new MeleeAttack({
      animations:['AttackAxeA','AttackAxeB'],cooldown:520,range:2.3,arc:90,damage:19,
      alternate:{when:'axeAway',attack:new MeleeAttack({
        animations:['AttackFist'],cooldown:KITS.janosik.fistCooldown,
        range:KITS.janosik.fistRange,arc:90,damage:KITS.janosik.fistDamage,
      })},
      empowered:{charges:'echoSwings',animations:['AttackEcho'],projectile:{
        kind:'echo',speed:12,range:KITS.janosik.echoRange,damage:KITS.janosik.echoDamage,piercing:true,
      }},
    }),
  }),
  'gypsy-king': new ConfiguredCharacter({
    id:'gypsy-king', name:'Gypsy King', role:'Crowd control', speed:4.6, maxHp:110,
    abilities:{skill:new PoisonTrailAbility(KITS['gypsy-king']),ult:new ConeStunAbility(KITS['gypsy-king'])},
    attack:new ProjectileAttack({kind:'coin',animations:['AttackCoin'],cooldown:650,range:9,speed:14,damage:18}),
  }),
};
