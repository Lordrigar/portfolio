export function applyProjectileImpact(world, shot, now) {
  const effect = shot.impact;
  if (effect?.type !== 'poisonPuddle') return;
  world.zones.push({
    id: ++world.counter,
    x: shot.x,
    z: shot.z,
    radius: effect.radius,
    ownerId: shot.ownerId,
    team: shot.team,
    expiresAt: now + effect.lifetime,
  });
  if (world.zones.length > 12) world.zones.shift();
}
