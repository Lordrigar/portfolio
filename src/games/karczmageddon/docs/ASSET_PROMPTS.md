# Karczmageddon — character, weapon and animation prompt pack

Status: production briefs for the accepted kits; costume details, names of clips
and animation durations below are proposed art/technical choices.

Current delivery: all four characters and five props are imported. See
[MODEL_ASSET_REVIEW.md](MODEL_ASSET_REVIEW.md) for inventory and preview instructions.
All required clips are present; review notes identify remaining visual/integration
work. These prompts remain the source briefs for future revisions.

The map uses **R3F primitives**. Generate characters and reusable handheld props,
not an arena, environment pack, poison cloud mesh or baked battle scene.

## How to use this pack

1. Make or approve a clean character reference first. Keep the same reference for
   all subsequent model/rig work. Fox already has one; see below.
2. For a character model, paste the **shared model prefix**, that character's
   **model prompt**, and the **shared exclusions**. Attach the approved reference
   if the generator supports images. Request one character per generation.
3. Generate weapons separately with the **shared prop prefix** and the individual
   prop prompt. Do not rely on an AI model to give clean detachable equipment.
4. Rig the approved character once. Animate that same mesh and skeleton; do not
   regenerate a new character for every animation. For each clip, paste the
   **animation prefix** and one row's action prompt. Clip names are export labels.
5. Treat polygon counts, rig, pivots, separate objects and export format as delivery
   requirements to verify in a 3D editor. A text prompt cannot guarantee them.

Start with Fox + his bottle + Idle/RunForward/AttackBottle. Validate in the browser
before paying to produce the remaining set. Reference images can guide shape and
style but do not supply a game-ready mesh, skeleton or animation by themselves.

## Where to add delivered models

The upload folders already exist under `public/games/karczmageddon/models/`:

```text
models/
  characters/
    fox/
      character.glb
      animations/
    krecik/
      character.glb
      animations/
    janosik/
      character.glb
      animations/
    gypsy-king/
      character.glb
      animations/
  weapons/
    fox/
    krecik/
    janosik/
    gypsy-king/
```

`character.glb` above is the intended filename, not an existing model. Drop each
base character into its own folder. Embedded animation clips in that GLB are fine.
If animations arrive as separate files, place them in that character's `animations/`
folder, for example `fox/animations/AttackBottle.glb`, using the same rig. Put the
separate weapon/prop GLBs in the matching `weapons/<character>/` folder using the
filenames in the props table below. `.gitkeep` files only preserve empty folders.

Prefer GLB with embedded textures. If the export is glTF with external textures
or buffers, keep its companion files beside the model with relative paths intact.
Keep editable source files, large generation intermediates and raw reference packs
outside `public/`; this directory is served directly to browsers. New files here
will enter the next portfolio build, but placing a file does not deploy it or
register it in the game automatically.

## Shared model prefix

```text
Create one original playable character for Karczmageddon, a colorful, absurdly
comic 3D arena game played from an elevated top-down camera on desktop and phone.
Use a cohesive chunky low-poly style: broad clean surfaces, exaggerated readable
proportions, strong silhouette, large hands and feet, simple stylized anatomy,
painted color blocks and matte materials. Character details must remain readable
when the character is small on screen. Design for visibility from above: distinctive
headwear, shoulders and weapon silhouette. Charming, scrappy and expressive.

Full body, neutral symmetrical A-pose, feet apart, arms separated from the torso,
hands relaxed and open for later weapon attachment. Neutral face suitable for
animation. Keep limbs and accessories clearly separated. One character only,
centered, no environment, no base or pedestal. Even neutral lighting if rendering
a reference image. Preserve the same proportions and costume across all outputs.

Delivery target for the eventual game mesh: approximately 10,000–20,000 triangles
including fixed costume pieces, excluding separately exported weapons; 1–2
materials where practical, up to 1024px textures, opaque surfaces wherever possible.
Clean deformable topology around shoulders, elbows, hips and knees. Avoid sculpted
micro-detail and dense fur. Handheld weapons are separate assets, not fused to hands.
```

## Shared exclusions

Use as a negative prompt where supported, otherwise append to the main prompt.

```text
No photorealism, realistic skin pores, individual fur strands, dense hair cards,
gritty military realism, gore, tiny unreadable ornaments, floating decorative text,
logos, UI, baked ground shadows, background scene, pedestal or multiple characters.
No extra limbs, fused fingers, fused arm-to-body gaps, weapon fused into a hand,
weapon embedded in torso, asymmetrical accidental anatomy or closed combat pose.
Do not imitate an existing commercial game's character or a film character.
```

## Fox — support

Reference to attach: [existing Fox sprite](/Users/nerdy/Developer/portfolio/public/games/fox-adventure/sprites/idle-00.png).
Use the actual image as identity reference; it is pixel art to translate into chunky
3D, not a request for flat pixel planes. The existing sprite is also available at
`public/games/fox-adventure/sprites/idle-00.png` in the repository.

### Model prompt

```text
An anthropomorphic drunken orange fox, the same character as the supplied reference,
translated faithfully into chunky low-poly 3D. Preserve the floppy mustard-yellow
knitted beanie with its bent tip, orange fur, large pointed ears with pale interiors,
white muzzle, dark nose, sleepy half-lidded eyes and large white-tipped bushy tail.
Preserve the reference's worn dark charcoal utility vest, brown strap and scruffy
workwear silhouette; use the reference for garment placement and colors. Do not
replace him with a generic fantasy fox or a realistic animal.

He is a disheveled but dependable support character: tired expression, slightly
rounded belly, short sturdy legs, oversized expressive paws and an amiable crooked
smile. Upright biped, readable face from above. Stylized flat fur planes. Tail is
part of the rig and stays clear of legs. The beanie tip may have one simple bone.
No bottle in his hands in the base model; bottles will be attached separately.
Keep small belt details simple and fixed, not loose physics props.
```

### Transformation brief

```text
Use the exact approved Fox mesh, costume and skeleton. Design a Liquid Courage
transformation pose: Fox straightens from his slouch, squares his shoulders, lifts
his chest, flexes his arms and looks unexpectedly confident, while remaining the
same scruffy fox with the yellow beanie. Keep height and ground contact stable.
Do not turn him into another species, replace his clothing, add armor plates,
generate a second incompatible model or bake a shield bubble into the mesh.
```

For MVP, use posture, expression, optional modest torso/arm blend shapes and runtime
shield VFX. A full muscle-body mesh swap is an optional later art decision, not a
requirement. Shield strength and collision size do not depend on visual bulk.

## Krecik — tank

### Model prompt

```text
An original anthropomorphic bodybuilder mole, small in stature but extremely broad
and muscular. Barrel chest, enormous rounded shoulders and forearms, short powerful
legs, huge digging paws with a few blunt ivory claws. Dark charcoal-brown fur in
simple flat surfaces, lighter warm gray muzzle, tiny eyes, small rounded pink nose,
almost no visible ears. Fierce concentration with a lovable absurd gym-bro attitude.
No resemblance to a specific existing cartoon mole character.

Oversized torso tapering to a thick waist, simple deep-red wrestling singlet and
broad black weightlifting belt with a plain steel buckle. Bare muscular arms;
feet are broad mole paws. Keep his small eyes visible under a strong brow. His
silhouette must be much wider than the fox and highlander. He fights with a giant
barbell-headed hammer, but generate this base character with empty open hands.
No fur strands, no veins or realistic bodybuilding skin detail. Neutral A-pose.
```

## Janosik — DPS

### Model prompt

```text
An original stylized Polish mountain highlander brigand, athletic and agile rather
than heavily armored. Broad shoulders, lean waist, sturdy boots and expressive
hands. Proud mischievous face, dark moustache, short dark hair. Distinctive black
goral hat with a simple pale decorative band and one short feather. Cream wool
trousers with large simplified dark embroidery shapes, an off-white shirt with
rolled sleeves, a saturated blue waistcoat and a broad leather belt with a red sash.
Use bold readable costume shapes rather than intricate embroidered textures.

Heroic scrappy mountain outlaw, confident forward attitude, compact silhouette
suited to close-range damage. His ciupaga is an iconic long-handled small axe, not
a huge fantasy battleaxe. Generate the body with empty hands; the ciupaga will be
a separate asset. No cape covering his arms or weapon motions. Neutral A-pose.
```

## Gypsy King / Cygan — crowd control

### Model prompt

```text
An original extravagant arena king whose defining visual identity is royalty:
an oversized gold crown with broad points and large purple gems, a deep-purple
short royal cape with cream trim, burgundy tunic, gold belt and sturdy dark boots.
Compact rounded body, broad expressive face, neatly groomed dark beard, theatrical
eyebrows and the smug confidence of someone about to deliver a very long lecture.

Build the character around crown, cape, gold and theatrical royal gestures; do not
use exaggerated ethnic facial traits or cultural caricature. Make the crown visible
from above, keep the short cape behind the shoulders and clear of arms and hands,
and use only a few large readable ornaments. One simple crown and one cape, no
floating entourage. Empty hands for separately attached throwing coins. No scepter
or sword. Neutral A-pose. Cape can use a few bones; no cloth simulation required.
```

## Weapons and handheld props

### Shared prop prefix

```text
Create one separate reusable game prop matching Karczmageddon's chunky colorful
low-poly character style. Clean bold silhouette, matte stylized materials, broad
color blocks, readable from an elevated top-down camera. One isolated object, no
hands, character, environment, support stand or pedestal. No lettering or logos.
For the delivered mesh, target 300–1,500 triangles and one material where practical,
up to 512px textures. Use simple opaque materials instead of complex refraction.
```

| Asset / proposed filename    | Individual prop prompt                                                                                                                                                                                                                                                                                                           | Pivot / attachment requirement                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `fox-bottle.glb`             | A stubby green glass drink bottle with a thick neck, chunky lip and simple tan label without text. Opaque painted-glass look with broad highlights, no simulated liquid or transparent refraction. Recognizable when spinning through the air.                                                                                   | Origin at grip; local +Y runs toward bottle opening                                          |
| `fox-restorative-bottle.glb` | A friendly restorative drink bottle using the same chunky proportions, with warm amber color, cream wrap and a prominent raised cross-shaped stopper. Readable healing identity through shape as well as color, no text.                                                                                                         | Same grip/orientation as attack bottle; mesh may be reused with changed material and stopper |
| `krecik-barbell-hammer.glb`  | An absurd gym-inspired two-handed war hammer: a sturdy short haft below a horizontal barbell head, with two matching stacks of oversized dark steel weight plates at opposite ends of that head. Thick metal collars, simple red center accent and a wrapped grip. Clearly a hammer swung by its haft, not a loose exercise bar. | Origin at primary hand grip; local +Y up haft toward head; supply second-hand grip marker    |
| `janosik-ciupaga.glb`        | A stylized Polish highland ciupaga: long warm wooden shaft with a compact steel axe head and a clearly visible single curved cutting edge. Simple leather grip and one broad red accent near the head. Elegant mountain tool/weapon, not a double-headed fantasy axe.                                                            | Origin at primary grip; local +Y toward axe head; identify blade's local facing              |
| `king-coin.glb`              | A thick oversized gold coin designed to fly like a shuriken. Beveled rim, simple raised crown emblem on each face, very shallow details and bold gold surfaces. Round coin silhouette with no razor spikes or lettering.                                                                                                         | Origin at geometric center; coin face normal local +Z, allowing runtime spin                 |

The bottle used for Fox's transformation can reuse the ordinary bottle. No need
to generate a third flask. Bottles/axes/coins shown in attacks are instances of
these assets, not permanently duplicated pieces inside character meshes.

## Animation production contract

These are delivery requirements, not assumptions that every generation tool
supports. If the tool cannot edit the supplied rig, retarget/bake in a 3D editor.

- Export skinned characters and clips as GLB/glTF. Preserve one stable skeleton
  per character; keep clip names unique and do not rename bones between exports.
- Runtime convention: Y up, character facing +Z, model root at ground midpoint.
  Normalize exports to this convention even if the source tool uses other axes.
- No horizontal root motion. Server/client movement code moves the gameplay root.
  Krecik's leap uses a runtime visual height arc; animation poses must not add a
  second root translation or change the authoritative hitbox.
- Animated clips cannot move the scene origin or scale the entire character.
- Propose a simple deform rig: root/pelvis/spine/chest/neck/head, arms/hands and
  legs/feet; minimal finger bones if needed. Add tail bones for Fox, simple cape
  bones for King and stable attachment nodes such as `Socket_Hand_R`.
- Janosik and Krecik hold separate weapons. Pose both hands to fixed grip markers;
  use IK or a correction pass so hands do not slide through equipment.
- Bake animation at 30 fps. Seamless loop boundaries for locomotion/idle. No baked
  camera motion, particles, projectiles, lighting changes or sound in character clips.
- Gameplay decides release, damage, charge completion and stun timing. Record useful
  visual markers (release/impact/recovery) during integration; they are not authority.
- Durations below are visual starting points. Adjust to shared combat timings,
  with short blends and clear wind-ups; do not let an AI clip set attack balance.

### Shared animation prefix

```text
Animate the supplied approved Karczmageddon character using its existing mesh and
skeleton. Preserve exact identity, body proportions, costume, materials and weapon
attachments. Exaggerated readable low-poly cartoon game motion, visible from an
elevated top-down camera. Strong anticipation, clear action silhouette and compact
recovery; no long cinematic acting. Keep world root stationary and feet grounded
except for specified airborne poses. No horizontal root motion, no camera motion,
no background, no particles, no baked projectiles or weapon flight. Animate only
the character and approved attached props. Deliver one named clip for this action.
```

## Shared clips — generate for all four characters

Use the animation prefix, then the action below. Match each character's personality:
Fox loose and sleepy, Krecik heavy and planted, Janosik springy and sharp, King
proud and theatrical. Holding poses must match the weapon sockets. Janosik also
needs unarmed locomotion/idle variants while his axe is away; these may come from
an upper-body pose override rather than a second complete animation set.

| Clip          | Loop / initial length | Action prompt                                                                                                                                           |
| ------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Idle`        | Yes / 2s              | Combat-ready idle with subtle breathing and restrained personality motion. No attacks or drinking. Keep feet fixed and return seamlessly to first pose. |
| `RunForward`  | Yes / 0.7s            | Run forward in place, facing forward with stable aim-ready upper body. Distinct footfalls, no horizontal translation.                                   |
| `RunBackward` | Yes / 0.8s            | Backpedal in place while looking and aiming forward; do not turn around. Maintain balance and clear alternating foot contacts.                          |
| `StrafeLeft`  | Yes / 0.7s            | Side-step run to the character's left in place, torso and head facing forward. Do not rotate toward travel direction.                                   |
| `StrafeRight` | Yes / 0.7s            | Side-step run to the character's right in place, torso and head facing forward. Do not rotate toward travel direction.                                  |
| `HitReact`    | No / 0.25s            | Short upper-body flinch and recovery, feet largely fixed. Readable without a long loss-of-control pose.                                                 |
| `Stunned`     | Yes / 1s              | Dazed, slack shoulders and swaying head; no stepping or falling. Stable looping pose so runtime can hold stun for exactly two seconds.                  |
| `Knockout`    | No / 0.8s             | Comical collapse without gore, ending in a stable fallen pose. No world-root translation. Hold final frame until round reset.                           |

Blend directional locomotion for diagonals and keep aim independent of travel.
For moving attacks, use an upper-body action layer over locomotion where practical;
two-handed hammer motions may need authored moving variants to avoid foot sliding.

## Fox — action clips

| Clip            | Loop / initial length | Action prompt                                                                                                                                                                                                                        |
| --------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AttackBottle`  | No / 0.5s             | Short scrappy overhand bottle toss with the right paw. Lean back briefly, snap forearm forward, open the paw at release, recover to ready stance. Bottle flight is added by runtime; do not animate a flying bottle inside the clip. |
| `SkillToast`    | No / 0.65s            | Lift a restorative bottle in a quick friendly toast, then underhand lob it toward the aimed position with an open-paw release. Helpful, confident gesture, distinct from the aggressive overhand basic attack.                       |
| `UltimateDrink` | No / 1s               | Take a fast determined swig, lower the bottle, square shoulders and flex into a confident protective stance. Keep the same Fox identity. No mesh replacement, bubble or particle effects baked into the clip.                        |
| `EmpoweredIdle` | Yes / 1.5s            | Confident chest-out combat idle, paws ready, beanie and tail unchanged. Stable root, no increased collision height.                                                                                                                  |
| `UltimateEnd`   | No / 0.5s             | Confidence fades into the familiar relaxed tipsy slouch, with one small head shake. Return to normal combat idle.                                                                                                                    |

For transformed movement/basic attacks, initially reuse the regular clips with a
posture layer or minor corrections rather than generating a complete duplicate set.

## Krecik — action clips

| Clip              | Loop / initial length | Action prompt                                                                                                                                                                                                                                    |
| ----------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AttackHammer`    | No / 0.75s            | Wind the barbell hammer slightly to one side and deliver one broad two-handed horizontal sweep, then recover. Both hands stay on the haft; heavy controlled follow-through. No spinning weapon detached from the hands.                          |
| `ChargeStart`     | No / 0.25s            | Lower center of gravity, brace hammer across chest and lean into an explosive shoulder-first rush. Short anticipation, clear forward intent.                                                                                                     |
| `ChargeLoop`      | Yes / 0.45s           | Powerful low forward sprint in place, hammer braced, shoulders set to shove enemies aside. Feet cycle rapidly, no horizontal translation. Loop must support immediate runtime exit.                                                              |
| `ChargeStopStomp` | No / 0.4s             | Plant one foot to brake, straighten slightly and stomp the other foot down beside the body with a short full-body jolt. Hammer stays held. A compact circular ground shock is added separately at runtime; no giant leap or ultimate-sized slam. |
| `UltimateTakeoff` | No / 0.3s             | Deep quick crouch and powerful leg extension, raising hammer for a leap. World root stays fixed; runtime supplies vertical travel.                                                                                                               |
| `UltimateAir`     | Yes / 0.4s            | Compact airborne pose, knees bent and hammer raised, prepared to land. No root-height animation; runtime supplies the arc and holds the pose as needed.                                                                                          |
| `UltimateLand`    | No / 0.55s            | Forceful two-foot landing into a low hammer slam, then recover. Broad powerful silhouette, clearly more dramatic than the charge-stop foot stomp. Runtime adds expanding impact ring and dust.                                                   |

ChargeStopStomp is interruptible movement's ending action, not an uninterruptible
long braking cinematic. Stop position comes from the simulation immediately; visual
recovery must not make him slide beyond it. Forced-stun/death stomp policy remains
open in SPEC.md and must not be decided by the animation.

## Janosik — action clips

| Clip               | Loop / initial length | Action prompt                                                                                                                                                                                             |
| ------------------ | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AttackAxeA`       | No / 0.45s            | Sharp compact diagonal ciupaga chop with clean anticipation and recovery. Athletic foot placement, axe stays attached to the hand.                                                                        |
| `AttackAxeB`       | No / 0.45s            | Complementary reverse diagonal ciupaga slash, ending in the same ready pose. Alternate with the first attack for variety, not an additional combo mechanic.                                               |
| `SkillThrow`       | No / 0.55s            | Cock the ciupaga back and throw it toward an aimed ground position, opening the weapon hand at release. End with the hand empty. Runtime detaches and flies the actual axe.                               |
| `AttackFist`       | No / 0.35s            | Short determined unarmed punch, with a tighter reach than the axe swing. Do not conjure a second axe.                                                                                                     |
| `CatchAxe`         | No / 0.25s            | Reach out and catch the returning axe at the grip, settle into armed stance. Runtime reattaches the weapon on the chosen visual catch marker.                                                             |
| `UltimateActivate` | No / 0.55s            | Plant feet, lift ciupaga in a proud mountain-warrior salute, then bring it to an aggressive ready position. Runtime adds a visible three-charge cue.                                                      |
| `AttackEcho`       | No / 0.55s            | A larger committed ciupaga sweep with strong forward follow-through, readable as launching a shockwave. No particle wave baked into the mesh animation. Used once for each of the three empowered swings. |

## Gypsy King — action clips

| Clip              | Loop / initial length | Action prompt                                                                                                                                                                                       |
| ----------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AttackCoin`      | No / 0.4s             | Pinch a coin between fingers, then sharply flick it forward with a dismissive royal wrist snap. Other hand maintains regal balance. Coin flight and spin are runtime-controlled.                    |
| `SkillMistStart`  | No / 0.45s            | With a smug grin, lift the short cape slightly and make a grand dismissive flourish behind the body, then return to movement-ready posture. Comedic but restrained, no baked smoke or particles.    |
| `UltimateWindup`  | No / 0.5s             | Draw upright, take a conspicuous breath, raise one lecturing index finger and lean toward the audience. Clearly readable warning before the cone effect.                                            |
| `UltimateLecture` | No / 0.65s            | Deliver a forceful theatrical lecture: emphatic pointing, open mouth and one broad forward hand gesture, crown firmly attached. Runtime triggers the cone and enemy stun at the agreed cast moment. |

The lecture animation does not need to last as long as the enemies' two-second
stun. Active mist can reuse normal locomotion with a subtle upper-body override;
do not replace movement with a stationary skill animation for its full duration.

## Effects to build in R3F, not model-generation assets

| Effect                  | Runtime approach / visual brief                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Fox poison puddle       | Flat translucent shape with a few bubbles and a clear boundary; restrained green/purple color, capped overlapping instances |
| Restorative impact      | Warm amber/cream splash and a brief cross motif; distinguish from poison by shape as well as color                          |
| Fox shields             | Lightweight translucent rim/bubble on Fox and smaller ally shield cue; no heavy refraction                                  |
| Krecik charge           | Small dust puffs and shoulder trail; never hide his silhouette                                                              |
| Charge-stop stomp       | Small quick ground ring, a few primitive rubble chips; clearly smaller than ultimate                                        |
| Krecik slam             | Telegraph circle, descending shadow, expanding ground ring and larger capped dust burst                                     |
| Janosik shockwaves      | Broad stylized traveling arcs with clear leading edges; obey shared collision rules                                         |
| King poison trail       | Sparse pooling puffs/ground shapes with distinct regal-purple accents and exposure buildup indicator                        |
| Lecture/stun            | Cone telegraph, brief sound-wave arcs, dazed marker over affected heads; marker remains readable for stun duration          |
| Target previews / teams | Circles, arcs, rings and simple icons; flat geometry or sprites, consistent with authoritative range                        |

## Export and inspection checklist

- One character mesh/skeleton identity per character; separate reusable weapons.
- No unintended weapon baked into the body's hand or duplicate axe after throwing.
- Consistent scale: proposed Fox/Janosik/King near 1.6–1.8 world units tall; Krecik
  shorter and wider. Normalize in the asset pipeline, not by regenerating designs.
- Ground-root origin, facing axis, sockets and grip markers verified in a viewer.
- Clip names, looping, bone tracks and end poses verified after final GLB export.
- Textures/materials meet budgets; shadows are not painted onto the ground mesh.
- Check aim/strafe/weapon release and catch at actual gameplay camera distance.
- Check charge can stop at arbitrary points without foot sliding or repeated stomp.
- Test asset loading, frame time and memory on desktop and real reference phones.
- Keep editable source/rig files and generation provenance separately from optimized
  runtime assets. Avoid shipping large generation intermediates in `public/`.
