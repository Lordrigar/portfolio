import { meleeAttack, projectileAttack, targetedThrowAttack } from './attacks.mjs';
// Initial playtest balance. Every value is enforced by the server.
export const POISON = { radius: 1.35, lifetime: 2600, linger: 1100, dps: 8, slow: 0.15 };
export const FIGHTERS = {
  fox: { name: 'Fox', role: 'Support', speed: 4.8, maxHp: 100, attack: targetedThrowAttack({ kind:'bottle', animations:['AttackBottle'], cooldown:750, range:8.5, speed:11, damage:12, impact:{type:'poisonPuddle',radius:POISON.radius,lifetime:POISON.lifetime} }) },
  krecik: { name: 'Krecik', role: 'Tank', speed: 4.2, maxHp: 145, attack: meleeAttack({ animations:['AttackHammer'], cooldown:900, range:2.2, arc:100, damage:25 }) },
  janosik: { name: 'Janosik', role: 'DPS', speed: 5, maxHp: 105, attack: meleeAttack({ animations:['AttackAxeA','AttackAxeB'], cooldown:520, range:2.3, arc:90, damage:19, alternate:{when:'axeAway',attack:meleeAttack({animations:['AttackFist'],cooldown:480,range:1.35,arc:90,damage:10})}, empowered:{charges:'echoSwings',animations:['AttackEcho'],projectile:{kind:'echo',speed:12,range:8,damage:16,piercing:true}} }) },
  'gypsy-king': { name: 'Gypsy King', role: 'Crowd control', speed: 4.6, maxHp: 110, attack: projectileAttack({kind:'coin',animations:['AttackCoin'],cooldown:650,range:9,speed:14,damage:18}) },
};
export const KITS = {
  fox: { skill: 'Na Zdrowie!', ultimate: 'Liquid Courage', cooldown: 9000, range: 8, heal: 30, healRadius: 1.8, shield: 45, allyShield: 25, allyRange: 3.5, duration: 6000 },
  krecik: { skill: 'Bulking Through', ultimate: 'Heavy Landing', cooldown: 10000, range: 7, chargeSpeed: 13, chargeMs: 650, contactDamage: 8, reduction: 0.5, stomp: 12, stompRadius: 2, slam: 40, slamRadius: 3, flightMs: 650 },
  janosik: { skill: 'Returning Ciupaga', ultimate: 'Mountain Echo', cooldown: 8000, range: 8, throwDamage: 22, returnDamage: 18, impactDamage: 8, impactRadius: 1, fistDamage: FIGHTERS.janosik.attack.alternate.attack.damage, fistRange: FIGHTERS.janosik.attack.alternate.attack.range, fistCooldown: FIGHTERS.janosik.attack.alternate.attack.cooldown, echoSwings: 3, echoDamage: FIGHTERS.janosik.attack.empowered.projectile.damage, echoRange: FIGHTERS.janosik.attack.empowered.projectile.range, duration: 10000 },
  'gypsy-king': { skill: 'Royal Presence', ultimate: 'History Lecture', cooldown: 11000, range: 6, duration: 4500, trailMs: 2200, trailDps: 7, mistRadius: .9, slowMs: 400, buildupMs: 700, stunMs: 2000, windupMs: 500, cone: 75 },
};
export const ULTIMATE = { max: 100, passivePerSecond: 3, perHealthDamage: 0.8 };
export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;
export function neutralInput() { return { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0, attack: false, fireSeq: 0, skillSeq: 0, ultSeq: 0 }; }
export function normalized(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return { x: 0, z: 0 };
  const length = Math.hypot(x, z);
  return length > 1 ? { x: x / length, z: z / length } : { x, z };
}
