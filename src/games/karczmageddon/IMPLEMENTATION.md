# First playable milestones

Authorized scope: implement, review, commit and push milestones 1–5 in order.
This delivers a basic-attack 1v1 playtest. Full skill/ultimate kits, public room
browsing and 2v2 remain later milestones. No remote deployment is requested.

1. Complete — arena: shared primitive map, mirrored spawns, three routes and elevated camera.
   Review: spawn/cover checks and production build; browser inspection.
2. Complete — desktop and mobile movement/aiming using supplied models and corrected
   weapon clips. Review: normalized movement/collision tests, production build,
   browser keyboard movement and visible twin-stick controls.
3. Complete — authoritative Socket.IO rooms, exclusive picks, validated input,
   fixed server ticks, local prediction, remote interpolation and reconnect tokens.
   Review: real-socket room/isolation/flood/reconnect tests and two-browser lobby
   and movement checks. Development: npm run dev:game. Production: npm start.
4. Fox bottle impact, poison ground zones, slow and damage; basic opponent attacks.
5. Elimination rounds, resets, first-to-three scoreboard and rematch.
