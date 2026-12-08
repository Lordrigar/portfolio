import { BaseAbility } from './BaseAbility.ts';
import type { AbilityContext, AbilitySlot, Input, Player, Preview } from '../types/contracts.ts';
import { mapFor } from '../world/map.mjs';
import { resolvePosition } from '../physics/collision.mjs';
import { lineOfSight, segmentCircle } from '../physics/queries.mjs';
import { revealAction } from '../world/visibility.mjs';
import { addEffect, radial } from './effects.ts';
interface ChargeParams {
  range: number;
  chargeSpeed: number;
  chargeMs: number;
  contactDamage: number;
  reduction: number;
  stomp: number;
  stompRadius: number;
}
export class ChargeAbility extends BaseAbility<ChargeParams> {
  readonly type = 'charge';
  override snapshot(p: Player) {
    return { charge: p.charge ? { startsAt: p.charge.startsAt, endsAt: p.charge.endsAt } : null };
  }
  override get canStop() {
    return true;
  }
  override status(p: Player, now: number, slot: AbilitySlot, aiming = false) {
    return aiming
      ? 'Aim · release to cast'
      : p.charge
        ? 'Release E to stop + stomp'
        : super.status(p, now, slot, aiming);
  }
  override counter(p: Player, now: number, slot: AbilitySlot) {
    return p.charge ? '■' : super.counter(p, now, slot);
  }
  override progress(p: Player, now: number, slot: AbilitySlot) {
    return p.charge ? 1 : super.progress(p, now, slot);
  }
  override ready(p: Player, now: number, slot: AbilitySlot) {
    return (
      Boolean(p.alive && p.connected !== false && !(p.stunUntil > now) && p.charge) ||
      super.ready(p, now, slot)
    );
  }
  cast({ actor: p, now }: AbilityContext) {
    this.animate(p, 'ChargeStart', now);
    p.charge = {
      dx: p.aimX,
      dz: p.aimZ,
      startsAt: now + 150,
      endsAt: now + this.params.chargeMs + 150,
      hitIds: [],
    };
  }
  override stop(ctx: AbilityContext) {
    const { actor: p, world, now, hits } = ctx;
    p.charge = null;
    p.vx = p.vz = 0;
    this.animate(p, 'ChargeStopStomp', now);
    p.actionLockUntil = now + 250;
    radial(world, p, this.params.stompRadius, this.params.stomp, hits);
    addEffect(world, 'stomp', p, this.params.stompRadius, now);
    revealAction(world, p, now);
  }
  override interrupt({ actor: p }: AbilityContext) {
    p.charge = null;
    p.vx = p.vz = 0;
  }
  override reset(p: Player) {
    p.charge = null;
  }
  override damageMultiplier(p: Player) {
    return p.charge ? 1 - this.params.reduction : 1;
  }
  override update(ctx: AbilityContext) {
    const { actor: p, world, now, dt, hits } = ctx,
      charge = p.charge,
      kit = this.params;
    if (!charge) return;
    if (now >= charge.endsAt) {
      this.stop(ctx);
      return;
    }
    if (now < charge.startsAt) return;
    if (p.actionName !== this.animation('ChargeLoop')) this.animate(p, 'ChargeLoop', now);
    const start = { x: p.x, z: p.z },
      step = kit.chargeSpeed * dt,
      end = resolvePosition(p.x + charge.dx * step, p.z + charge.dz * step, undefined, mapFor(p));
    Object.assign(p, end, { vx: charge.dx * kit.chargeSpeed, vz: charge.dz * kit.chargeSpeed });
    for (const enemy of world.players)
      if (
        enemy.alive &&
        enemy.team !== p.team &&
        !charge.hitIds.includes(enemy.id) &&
        segmentCircle(start, end, enemy, mapFor(p).arena.playerRadius * 2) !== null &&
        lineOfSight(start, enemy)
      ) {
        charge.hitIds.push(enemy.id);
        const sign = (enemy.x - p.x) * -charge.dz + (enemy.z - p.z) * charge.dx >= 0 ? 1 : -1;
        for (let i = 0; i < 8; i++)
          Object.assign(
            enemy,
            resolvePosition(
              enemy.x - charge.dz * sign * 0.2,
              enemy.z + charge.dx * sign * 0.2,
              undefined,
              mapFor(enemy),
            ),
          );
        hits.push([enemy, kit.contactDamage, p.id]);
      }
    if (Math.hypot(end.x - start.x, end.z - start.z) < step * 0.7) this.stop(ctx);
  }
  preview(p: Player, input: Input): Preview {
    const yaw = Math.atan2(input.aimX ?? p.aimX, input.aimZ ?? p.aimZ),
      result: Preview = { yaw, color: '#e4772f' };
    if (p.charge) {
      result.area = { ...p, radius: this.params.stompRadius };
      return result;
    }
    let end = { x: p.x, z: p.z },
      remaining = (this.params.chargeSpeed * this.params.chargeMs) / 1000;
    while (remaining > 1e-6) {
      const step = Math.min(remaining, this.params.chargeSpeed / 30),
        next = resolvePosition(
          end.x + Math.sin(yaw) * step,
          end.z + Math.cos(yaw) * step,
          undefined,
          mapFor(p),
        ),
        traveled = Math.hypot(next.x - end.x, next.z - end.z);
      end = next;
      remaining -= step;
      if (traveled < step * 0.7) break;
    }
    return {
      ...result,
      lane: { from: p, to: end, width: mapFor(p).arena.playerRadius * 2 },
      area: { ...end, radius: this.params.stompRadius },
    };
  }
}
