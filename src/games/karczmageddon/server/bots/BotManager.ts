import type { MapDefinition } from '../../shared/types/catalog.ts';
import type { Room } from '../types.ts';
import { BotNavigator } from './BotNavigator.ts';
import { ArenaBotController, type BaseBotController } from './BotController.ts';
export class BotManager {
  private controllers = new Map<string, { controller: BaseBotController; map: MapDefinition }>();
  private navigators = new WeakMap<object, BotNavigator>();
  synchronize(rooms: Iterable<Room>) {
    const active = new Set(
      [...rooms].flatMap((r) => r.players.filter((p) => p.bot).map((p) => p.id)),
    );
    for (const id of this.controllers.keys()) if (!active.has(id)) this.controllers.delete(id);
  }
  update(room: Room, now: number) {
    if (!room.players.some((p) => p.bot)) return;
    let navigator = this.navigators.get(room.map);
    if (!navigator) {
      navigator = new BotNavigator(room.map);
      this.navigators.set(room.map, navigator);
    }
    for (const p of room.players.filter((p) => p.bot)) {
      let entry = this.controllers.get(p.id);
      if (!entry || entry.map !== room.map) {
        entry = { controller: new ArenaBotController(navigator), map: room.map };
        this.controllers.set(p.id, entry);
      }
      p.input = entry.controller.input(room, p, now);
      p.inputAt = now;
    }
  }
}
