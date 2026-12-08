# Character asset delivery review — 2026-12-04

All four characters and five separate props are imported under
`public/games/karczmageddon/models/`, grouped by character. Fox uses the previously
supplied v2 assets. Krecik, Janosik and the King come from the remaining-character
archive. Only the GLBs were extracted; bundled Python scripts were not executed
and their included audit was not used as independent verification.

## Inventory and validation

| Character  | Triangles | Joints | Required clips |   Additional clips |
| ---------- | --------: | -----: | -------------: | -----------------: |
| Fox v2     |     6,696 |     20 |        13 / 13 |                  0 |
| Krecik     |     5,580 |     17 |        15 / 15 |                  0 |
| Janosik    |     6,896 |     17 |        15 / 15 | 5 unarmed variants |
| Gypsy King |     6,948 |     19 |        12 / 12 |                  0 |

| Separate prop      | Folder             | Triangles |
| ------------------ | ------------------ | --------: |
| Attack bottle      | weapons/fox        |       384 |
| Restorative bottle | weapons/fox        |       344 |
| Barbell hammer     | weapons/krecik     |       672 |
| Ciupaga            | weapons/janosik    |       172 |
| Gold coin          | weapons/gypsy-king |       480 |

All nine GLBs pass Khronos format validation with **zero errors and zero warnings**.
All 60 animation clips produce finite geometry at 21 sampled times per clip.
No horizontal actor/root translation or scale tracks were found. Socket/grip nodes
produce informational empty-node messages as expected. Colors are embedded as
vertex colors; no separate image textures are missing. Each character has a stable
skin/skeleton with both hand sockets. These checks do not prove final art quality,
perfect skin deformation or gameplay behavior.

## Preview

```sh
npm ci
npm run audit:models
npm run dev -- --host 127.0.0.1
```

Open [the local roster preview](http://127.0.0.1:5173/games/karczmageddon/model-preview/).
Select a character, then its body or matching props. Camera framing adapts to asset
bounds. Clip selection, scrub/pause/speed, skeleton and wireframe work per asset.
The inspector attaches props to `Socket_Hand_R`; Fox switches bottles for SkillToast,
and Janosik's unarmed clips/AttackFist hide the axe. Rest pose shows the unarmed bind
pose. Held weapons remain attached
through throwing clips so this is not a projectile or release/catch simulation.

The shared catalog in `asset-catalog.mjs` lists paths, required clips and default
props. `npm run audit:models` refreshes `models-audit.json`, used by the preview.
`npm run audit:fox` remains a compatibility alias and now audits the full roster.
Reload the preview after replacing GLBs to clear previously loaded model caches.

## Weapon pose corrections

The preview uses `weapon-poses.mjs` to prepare corrected Krecik/Janosik clips from
the original exports. The carry grip is farther forward, the weapon is tilted away
from the face, and attack arcs stay in front of the torso. Both arms are solved to
the primary and secondary grip points. The existing haft has enough space to move
the primary grasp lower; no character or weapon geometry changes are required.

Corrections are sampled into reusable local bone tracks once when preparing a
character, rather than solving IK every rendered frame. Original GLBs remain the
source assets; future gameplay must use both `prepareWeaponAnimations` and
`fitWeaponToGrip`. Unarmed and knockout clips retain their original animations.

Regression tests sample actual weapon vertices and both hand grips across the
corrected clips, checking frontal head clearance, grip drift below 0.004 units and
preservation of the original animation data. These are targeted checks for the
current assets, not a general collision solver for every possible animation blend.

## Remaining art/integration work

- Krecik's `ChargeStopStomp` is present, but its supplied motion is an early
  crouch/bracing pose. Refine it into the readable foot stomp in the brief.
- Inspect clipping and transitions when blending these clips in gameplay. The
  inspector now corrects both arm grips for the hammer/axe; authored originals
  still contain the initial approximate arm placement.
- Janosik's five Unarmed clips are extra support for axe-away gameplay, not additional
  attacks or changes to the agreed kit.
- Inspect knees/shoulders/tail/cape, foot contact, knockout ground contact and loop
  seams. Blended skin weights and valid files alone are not visual approval.
- Projectile flight, weapon release/catch markers, leap arcs, ground impacts,
  poison, healing, shields, stun and the three-charge ultimate indicator are runtime
  work. The preview does not implement these game mechanics.
- Confirm desired relative character sizes before gameplay integration. Preserve
  original exports; normalize runtime actor groups if necessary.
- Desktop/narrow browser checks do not replace performance testing on real phones.

The preview route is also explicitly supported by the production Express server;
missing asset requests still return 404. The model preview is lazy-loaded so the
3D renderer is not added to the portfolio landing page's initial bundle.
