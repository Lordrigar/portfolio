import type { MapDefinition } from '../../shared/types/catalog.ts';
import type { Point } from '../../shared/types/contracts.ts';
import { segmentBox } from '../../shared/physics/queries.mjs';
import { resolvePosition } from '../../shared/physics/collision.mjs';
/** Static, radius-aware grid shared by every bot in a room; no actor positions are cached. */
export class BotNavigator {
  readonly nodes: Point[] = [];
  readonly neighbors = new Map<number, number[]>();
  constructor(
    readonly map: MapDefinition,
    readonly cellSize = 1,
  ) {
    const width = Math.floor(map.arena.width / cellSize),
      depth = Math.floor(map.arena.depth / cellSize);
    const grid = new Map<string, number>();
    for (let z = 0; z < depth; z++)
      for (let x = 0; x < width; x++) {
        const p = {
          x: (x + 0.5) * cellSize - map.arena.width / 2,
          z: (z + 0.5) * cellSize - map.arena.depth / 2,
        };
        const resolved = resolvePosition(p.x, p.z, map.arena.playerRadius + 0.1, map);
        if (Math.hypot(resolved.x - p.x, resolved.z - p.z) > 0.001) continue;
        grid.set(`${x},${z}`, this.nodes.length);
        this.nodes.push(p);
      }
    for (const [key, index] of grid) {
      const [x, z] = key.split(',').map(Number),
        adjacent = [];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const to = grid.get(`${x + dx},${z + dz}`);
          if (to !== undefined && this.clear(this.nodes[index], this.nodes[to])) adjacent.push(to);
        }
      this.neighbors.set(index, adjacent);
    }
  }
  clear(a: Point, b: Point): boolean {
    return !this.map.cover.some(
      (rect) => segmentBox(a, b, rect, this.map.arena.playerRadius + 0.08) !== null,
    );
  }
  destination(point: Point): Point {
    return resolvePosition(point.x, point.z, this.map.arena.playerRadius + 0.1, this.map);
  }
  private nearest(p: Point): number {
    let best = -1,
      distance = Infinity;
    this.nodes.forEach((node, i) => {
      const d = Math.hypot(p.x - node.x, p.z - node.z);
      if (d < distance && this.clear(p, node)) {
        best = i;
        distance = d;
      }
    });
    if (best < 0)
      this.nodes.forEach((node, i) => {
        const d = Math.hypot(p.x - node.x, p.z - node.z);
        if (
          d < distance &&
          !this.map.cover.some(
            (rect) => segmentBox(p, node, rect, this.map.arena.playerRadius * 0.9) !== null,
          )
        ) {
          best = i;
          distance = d;
        }
      });
    return best;
  }
  route(from: Point, to: Point): Point[] {
    if (this.clear(from, to)) return [to];
    const start = this.nearest(from),
      goal = this.nearest(to);
    if (start < 0 || goal < 0) return [];
    const open = new Set([start]),
      came = new Map<number, number>(),
      g = new Map([[start, 0]]);
    const heuristic = (id: number) =>
      Math.hypot(this.nodes[id].x - this.nodes[goal].x, this.nodes[id].z - this.nodes[goal].z);
    for (let budget = 0; open.size && budget < this.nodes.length; budget++) {
      let current = -1,
        score = Infinity;
      for (const id of open) {
        const f = g.get(id)! + heuristic(id);
        if (f < score) {
          score = f;
          current = id;
        }
      }
      if (current === goal) {
        const path = [this.nodes[current]];
        while (came.has(current)) {
          current = came.get(current)!;
          path.unshift(this.nodes[current]);
        }
        return [...path, to];
      }
      open.delete(current);
      for (const next of this.neighbors.get(current) ?? []) {
        const cost =
          g.get(current)! +
          Math.hypot(
            this.nodes[next].x - this.nodes[current].x,
            this.nodes[next].z - this.nodes[current].z,
          );
        if (cost >= (g.get(next) ?? Infinity)) continue;
        came.set(next, current);
        g.set(next, cost);
        open.add(next);
      }
    }
    return [];
  }
}
