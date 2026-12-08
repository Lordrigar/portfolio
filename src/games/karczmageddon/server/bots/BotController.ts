import type { Room, Player, Input } from '../types.ts';
import type { Point } from '../../shared/types/contracts.ts';
import { neutralInput } from '../../shared/input/input.mjs';
import { primaryStats } from '../../shared/attacks/primary-aim.mjs';
import { canSee } from '../../shared/world/visibility.mjs';
import { lineOfSight } from '../../shared/physics/queries.mjs';
import { AbilityTactics } from './AbilityTactics.ts';
import { BotNavigator } from './BotNavigator.ts';
export abstract class BaseBotController {
  abstract input(room: Room, actor: Player, now: number): Input;
}
/** Starter opponent: 10 Hz decisions, visible targets only, ordinary intent commands. */
export class ArenaBotController extends BaseBotController {
  private nextThink = 0;
  private nextPath = 0;
  private path: Point[] = [];
  private pathGoal: Point | null = null;
  private patrol = 0;
  private held: Input = neutralInput();
  constructor(
    readonly navigator: BotNavigator,
    readonly tactics = new AbilityTactics(),
  ) {
    super();
  }
  private steer(actor: Player, goal: Point, now: number): Point {
    goal = this.navigator.destination(goal);
    if (this.navigator.clear(actor, goal)) {
      this.path = [];
      return this.direction(actor, goal);
    }
    if (
      now >= this.nextPath ||
      !this.pathGoal ||
      Math.hypot(goal.x - this.pathGoal.x, goal.z - this.pathGoal.z) > 1.5
    ) {
      this.path = this.navigator.route(actor, goal);
      this.pathGoal = { ...goal };
      this.nextPath = now + 600;
    }
    while (
      this.path.length &&
      Math.hypot(actor.x - this.path[0].x, actor.z - this.path[0].z) < 0.35
    )
      this.path.shift();
    // Skip intermediate nodes where the full actor radius has a clear path.
    for (let i = this.path.length - 1; i > 0; i--)
      if (this.navigator.clear(actor, this.path[i])) {
        this.path.splice(0, i);
        break;
      }
    return this.path[0] ? this.direction(actor, this.path[0]) : { x: 0, z: 0 };
  }
  private direction(from: Point, to: Point): Point {
    const dx = to.x - from.x,
      dz = to.z - from.z,
      d = Math.hypot(dx, dz);
    return d > 0.12 ? { x: dx / d, z: dz / d } : { x: 0, z: 0 };
  }
  input(room: Room, actor: Player, now: number): Input {
    if (room.phase !== 'playing' || !actor.alive || actor.stunUntil > now) {
      this.nextThink = 0;
      this.nextPath = 0;
      this.path = [];
      this.held = neutralInput();
      return this.held;
    }
    if (now < this.nextThink) return this.held;
    this.nextThink = now + 100;
    const input: Input = {
      ...neutralInput(),
      fireSeq: Math.max(actor.lastFireSeq ?? 0, actor.input.fireSeq ?? 0),
      skillSeq: Math.max(actor.lastSkillSeq ?? 0, actor.input.skillSeq ?? 0),
      ultSeq: Math.max(actor.lastUltSeq ?? 0, actor.input.ultSeq ?? 0),
    };
    const enemies = room.players
      .filter((p) => p.team !== actor.team && p.alive && p.connected && canSee(room, actor, p, now))
      .sort(
        (a, b) =>
          Math.hypot(a.x - actor.x, a.z - actor.z) - Math.hypot(b.x - actor.x, b.z - actor.z),
      );
    const enemy = enemies[0],
      attack = primaryStats(actor);
    const d = enemy ? Math.hypot(enemy.x - actor.x, enemy.z - actor.z) : Infinity;
    let goal: Point;
    if (enemy) {
      const preferred = attack.range * (attack.type === 'melee' ? 0.7 : 0.72);
      if (lineOfSight(actor, enemy) && d <= preferred) {
        goal =
          attack.type !== 'melee' && d < attack.range * 0.35
            ? { x: actor.x + (actor.x - enemy.x) * 2, z: actor.z + (actor.z - enemy.z) * 2 }
            : actor;
      } else goal = enemy;
    } else {
      // Exploration uses public terrain/objectives, never hidden opponent coordinates.
      const points = [
        ...room.map.bushes,
        ...(room.map.pickups ?? []),
        room.map.spawns[1 - (actor.team ?? 0)],
      ];
      const offset = actor.id.charCodeAt(0) % points.length;
      goal = points[(this.patrol + offset) % points.length];
      if (Math.hypot(goal.x - actor.x, goal.z - actor.z) < 1) this.patrol++;
    }
    const pickup = (room.pickups ?? [])
      .filter(
        (p) =>
          p.available &&
          (p.type === 'health'
            ? actor.hp / actor.maxHp < 0.55
            : p.type === 'damage-boost' && d < 8) &&
          Math.hypot(p.x - actor.x, p.z - actor.z) < (p.type === 'health' ? 12 : 5),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - actor.x, a.z - actor.z) - Math.hypot(b.x - actor.x, b.z - actor.z),
      )[0];
    if (pickup) goal = pickup;
    const move = this.steer(actor, goal, now);
    input.moveX = move.x;
    input.moveZ = move.z;
    let aim: Point = enemy ?? {
      x: actor.x + (move.x || actor.aimX),
      z: actor.z + (move.z || actor.aimZ),
    };
    const cast = this.tactics.choose(actor, room, enemy, now);
    if (cast) {
      input[cast.slot === 'skill' ? 'skillSeq' : 'ultSeq']++;
      aim = cast.target;
    }
    const direction = this.direction(actor, aim);
    input.aimX = direction.x || direction.z ? direction.x : actor.aimX;
    input.aimZ = direction.x || direction.z ? direction.z : actor.aimZ;
    input.targetX = aim.x;
    input.targetZ = aim.z;
    if (
      !cast &&
      enemy &&
      lineOfSight(actor, enemy) &&
      d <= attack.range &&
      now >= (actor.nextAttackAt ?? 0) &&
      !(actor.actionLockUntil > now)
    ) {
      input.fireSeq++;
      input.fireAimX = input.aimX;
      input.fireAimZ = input.aimZ;
      input.fireTargetX = enemy.x;
      input.fireTargetZ = enemy.z;
    }
    this.held = input;
    return input;
  }
}
