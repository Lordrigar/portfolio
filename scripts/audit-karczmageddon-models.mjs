import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import validator from 'gltf-validator';
import { AnimationMixer, Box3, LoopOnce, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assets } from '../src/games/karczmageddon/assets/asset-catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const report = {
  source:
    'User-supplied Fox v2 and remaining-character archives, 2026-12-04; bundled scripts not executed.',
  models: [],
};
for (const asset of assets) {
  const { id } = asset;
  const relative = `public${asset.url}`;
  const bytes = await readFile(path.join(root, relative));
  if (
    bytes.toString('utf8', 0, 4) !== 'glTF' ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length
  )
    throw Error(`Invalid GLB header: ${relative}`);
  const jsonLength = bytes.readUInt32LE(12);
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  const validation = await validator.validateBytes(new Uint8Array(bytes), {
    uri: relative,
    maxIssues: 100,
  });
  const gltf = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  gltf.scene.updateMatrixWorld(true);
  const size = new Box3().setFromObject(gltf.scene, true);
  const meshes = [];
  gltf.scene.traverse((object) => {
    if (!object.isMesh) return;
    const geometry = object.geometry;
    const weights = geometry.getAttribute('skinWeight');
    const influences = {};
    if (weights)
      for (let i = 0; i < weights.count; i++) {
        const count = [weights.getX(i), weights.getY(i), weights.getZ(i), weights.getW(i)].filter(
          (n) => n > 0,
        ).length;
        influences[count] = (influences[count] || 0) + 1;
      }
    meshes.push({
      name: object.name,
      triangles: (geometry.index?.count ?? geometry.attributes.position.count) / 3,
      vertices: geometry.attributes.position.count,
      skinned: !!object.isSkinnedMesh,
      influences,
    });
  });
  const clips = [];
  for (const clip of gltf.animations) {
    const mixer = new AnimationMixer(gltf.scene);
    const action = mixer.clipAction(clip);
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const animatedBounds = new Box3();
    let finite = true;
    for (let step = 0; step <= 20; step++) {
      mixer.setTime((clip.duration * step) / 20);
      gltf.scene.updateMatrixWorld(true);
      const sample = new Box3().setFromObject(gltf.scene, true);
      finite &&= [...sample.min, ...sample.max].every(Number.isFinite);
      animatedBounds.union(sample);
    }
    clips.push({
      name: clip.name,
      duration: clip.duration,
      tracks: clip.tracks.length,
      finiteSamples: finite,
      sampledBounds: { min: animatedBounds.min.toArray(), max: animatedBounds.max.toArray() },
      horizontalRootMotion: clip.tracks.some((track) =>
        /^(Fox|Krecik|Janosik|King|Root)\.(position|scale)$/.test(track.name),
      ),
    });
    mixer.stopAllAction();
    mixer.uncacheRoot(gltf.scene);
  }
  report.models.push({
    id,
    file: relative,
    bytes: bytes.length,
    triangles: meshes.reduce((sum, mesh) => sum + mesh.triangles, 0),
    vertices: meshes.reduce((sum, mesh) => sum + mesh.vertices, 0),
    meshes,
    materials: document.materials?.length ?? 0,
    textures: document.textures?.length ?? 0,
    skins: document.skins?.length ?? 0,
    joints: document.skins?.reduce((sum, skin) => sum + skin.joints.length, 0) ?? 0,
    sockets: document.nodes
      .filter((node) => node.name?.startsWith('Socket_'))
      .map((node) => node.name),
    bounds: {
      min: size.min.toArray(),
      max: size.max.toArray(),
      size: size.getSize(new Vector3()).toArray(),
    },
    clips,
    requiredClips: asset.requiredClips ?? [],
    missingClips: (asset.requiredClips ?? []).filter(
      (name) => !clips.some((clip) => clip.name === name),
    ),
    extraClips: clips
      .filter((clip) => !(asset.requiredClips ?? []).includes(clip.name))
      .map((clip) => clip.name),
    validation: {
      errors: validation.issues.numErrors,
      warnings: validation.issues.numWarnings,
      infos: validation.issues.numInfos,
      messages: validation.issues.messages,
    },
  });
}
const output = path.join(root, 'src/games/karczmageddon/assets/models-audit.json');
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
for (const model of report.models)
  console.log(
    `${model.id}: ${model.triangles} triangles; ${model.joints} joints; ${model.clips.length} clips; validator ${model.validation.errors} errors / ${model.validation.warnings} warnings. Missing clips: ${model.missingClips.join(', ') || 'none'}`,
  );
if (
  report.models.some(
    (model) =>
      model.validation.errors ||
      model.missingClips.length ||
      model.clips.some((clip) => !clip.finiteSamples),
  )
)
  process.exitCode = 1;
