# Fox v2 asset review — 2026-12-04

The full roster is now available in the same preview. See
[MODEL_ASSET_REVIEW.md](MODEL_ASSET_REVIEW.md) for all characters and the shared audit command.

Verdict: **complete planned file/clip inventory and clean format validation**.
Visual approval and gameplay integration are still separate steps. V2 replaces
the original Fox and bottle, and adds a restorative bottle. The GLBs are copied
unchanged from the user's v2 archive; the bundled generator script was not run.

## Preview and repeatable checks

```sh
npm ci
npm run audit:models
npm run dev -- --host 127.0.0.1
```

Open [the local model preview](http://127.0.0.1:5173/games/karczmageddon/model-preview/).
The audit refreshes `models-audit.json`, which provides the preview's inventory and
validation data. Rerun after changing GLBs. Reload the browser after replacing
models to clear its loaded-model cache.

The preview has animation selection, pause/speed/scrubbing, camera presets,
wireframe/skeleton toggles and hand attachment inspection. SkillToast holds the
restorative bottle; other clips hold the normal bottle. Bottles intentionally
stay attached throughout clips; projectile release/flight is not implemented.

## V2 inventory

| Check                       | Fox                 | Normal bottle       | Restorative bottle  |
| --------------------------- | ------------------- | ------------------- | ------------------- |
| Format                      | GLB 2.0             | GLB 2.0             | GLB 2.0             |
| Bytes                       | 1,455,000           | 47,232              | 42,460              |
| Triangles                   | 6,696               | 384                 | 344                 |
| Vertices                    | 20,088              | 1,152               | 1,032               |
| Materials                   | 1                   | 1                   | 1                   |
| Image textures              | None; vertex colors | None; vertex colors | None; vertex colors |
| Rig                         | One skin, 20 joints | Rigid prop          | Rigid prop          |
| Validator errors / warnings | 0 / 0               | 0 / 0               | 0 / 0               |

Fox retains `Socket_Hand_L` and `Socket_Hand_R`. The validator's two informational
empty-node messages describe these intentional sockets. The old skinned-mesh
hierarchy warning is resolved.

All 13 planned clips are present on the same character:

- Idle, RunForward, RunBackward, StrafeLeft, StrafeRight
- HitReact, Stunned, Knockout
- AttackBottle, SkillToast
- UltimateDrink, EmpoweredIdle, UltimateEnd

Twenty-one sampled poses per clip produced finite animated bounds. No horizontal
root-motion tracks were found. This is a structural check, not a guarantee of
ideal posing, seamless blending, ground contact or gameplay timings.

## Changes from v1

- 10 missing clips added; inventory is now 13/13.
- Restorative bottle added.
- Blended skin weights added: 7,064 vertices use two bones; 13,024 use one.
  About 35% of the mesh now blends adjacent bones, versus none in v1. Single-bone
  regions are not inherently defects; inspect flexible joint transitions visually.
- Skinned mesh moved to scene level, resolving the hierarchy warning.
- Hand socket rotations changed. Recheck grip through the throw/heal/drink poses.
- Rest width changed to approximately 1.55 units; height remains approximately
  1.91 units including ears. Inspect the new rest pose before using it for retargeting.

## Remaining visual/integration checks

- Approve silhouette, costume and level of detail from elevated gameplay angles.
- Inspect elbows, shoulders, hips, knees and tail transitions in every action.
- Check running/strafe loop seams, feet and moving/aiming blends.
- Check bottle grip and choose release/catch markers in gameplay code.
- Confirm knockout settles above the ground and ultimate poses read clearly.
- Add runtime healing, shield, puddle, projectile and transformation effects.
- Measure sustained performance on actual iOS/Android phones; viewport simulation
  and small model size alone cannot establish mobile performance.

No new model generation is required just to fill the original clip checklist.
