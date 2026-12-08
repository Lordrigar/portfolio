import { SynthwaveScene } from '../../../SynthwaveLanding.jsx';
import { GameNav, portraitUrl } from '../pages/NeonPage.jsx';
import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { AnimationMixer, LoopOnce, LoopRepeat, PCFShadowMap, SkeletonHelper } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import audit from '../assets/models-audit.json';
import { assets, characters, defaultProp } from '../assets/asset-catalog.mjs';
import { fitWeaponToGrip, prepareWeaponAnimations } from '../assets/weapon-poses.mjs';
import '../styles/model-preview.css';

const ASSET_URLS = assets.map((asset) => asset.url);
const TOTAL_CLIPS = audit.models.reduce((total, model) => total + model.clips.length, 0);
const VIEWS = ['Three-quarter', 'Arena', 'Front', 'Back', 'Side', 'Top'];

class PreviewError extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <div className="kp-error" role="alert">
        <h2>Preview could not load</h2>
        <p>{this.state.error.message}</p>
        <p>Check that WebGL is available and the model files can be loaded. Reload to try again.</p>
      </div>
    ) : (
      this.props.children
    );
  }
}

function copyModel(scene) {
  const model = clone(scene);
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry = object.geometry.clone();
    object.material = Array.isArray(object.material)
      ? object.material.map((material) => material.clone())
      : object.material.clone();
    object.castShadow = true;
    object.receiveShadow = true;
    // Avoid a rest-pose bounding sphere clipping an animated arm/tail in this inspector.
    object.frustumCulled = false;
  });
  return model;
}

function disposeModel(model) {
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry.dispose();
    (Array.isArray(object.material) ? object.material : [object.material]).forEach((material) =>
      material.dispose(),
    );
  });
}

function CameraRig({ view, asset, rotate, reset }) {
  const { camera, gl } = useThree();
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);
  useEffect(() => {
    const bounds = audit.models.find((model) => model.id === asset).bounds;
    const extent = Math.max(...bounds.size);
    const center = bounds.min.map((value, i) => (value + bounds.max[i]) / 2);
    const scale = extent / 1.9;
    controls.enableDamping = true;
    controls.minDistance = extent * 0.6;
    controls.maxDistance = extent * 8;
    const positions = {
      'Three-quarter': [3.4, 1.6, 4.8],
      Arena: [0, 6.6, 5],
      Front: [0, 0.45, 5.2],
      Back: [0, 0.45, -5.2],
      Side: [5.2, 0.45, 0],
      Top: [0, 6.1, 0.001],
    };
    camera.position.set(...positions[view].map((value, i) => center[i] + value * scale));
    controls.target.set(...center);
    controls.update();
  }, [controls, camera, view, asset, reset]);
  useEffect(() => () => controls.dispose(), [controls]);
  useFrame((_, delta) => {
    controls.autoRotate = rotate;
    controls.autoRotateSpeed = 1.2;
    controls.update(delta);
  });
  return null;
}

function Asset({
  asset,
  clip,
  playing,
  speed,
  repeat,
  seek,
  wireframe,
  skeleton,
  heldWeapon,
  onTick,
  onReady,
}) {
  const sources = useLoader(GLTFLoader, ASSET_URLS);
  const selected = assets.find((item) => item.id === asset);
  const source = sources[assets.findIndex((item) => item.id === asset)];
  const isCharacter = selected.kind === 'character';
  const propId = isCharacter ? defaultProp(selected.owner, clip) : null;
  const propSource = propId ? sources[assets.findIndex((item) => item.id === propId)] : null;
  const model = useMemo(() => copyModel(source.scene), [source]);
  const weapon = useMemo(() => (propSource ? copyModel(propSource.scene) : null), [propSource]);
  const mixer = useMemo(() => new AnimationMixer(model), [model]);
  const actionRef = useRef(null);
  const tick = useRef(0);
  const helper = useMemo(() => new SkeletonHelper(model), [model]);
  const clipData = useMemo(
    () => (isCharacter ? prepareWeaponAnimations(source, selected.owner) : source.animations),
    [source, selected.owner, isCharacter],
  );

  useEffect(() => {
    onReady();
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      disposeModel(model);
      helper.geometry.dispose();
      helper.material.dispose();
    };
  }, [model, mixer, helper, onReady]);
  useEffect(
    () => () => {
      if (weapon) disposeModel(weapon);
    },
    [weapon],
  );

  useEffect(() => {
    mixer.stopAllAction();
    model.traverse((object) => {
      if (object.isSkinnedMesh) object.skeleton.pose();
    });
    const selected = clipData.find((animation) => animation.name === clip);
    actionRef.current = selected ? mixer.clipAction(selected).reset().play() : null;
    if (actionRef.current) {
      actionRef.current.setLoop(repeat ? LoopRepeat : LoopOnce, repeat ? Infinity : 1);
      actionRef.current.clampWhenFinished = true;
    }
    mixer.update(0);
    onTick(0);
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, model, clip, clipData, repeat, onTick]);

  useEffect(() => {
    if (!actionRef.current) return;
    actionRef.current.paused = false;
    actionRef.current.time = seek.time;
    mixer.update(0);
  }, [seek, mixer]);

  useEffect(() => {
    const socket = isCharacter && heldWeapon && weapon && model.getObjectByName('Socket_Hand_R');
    if (socket) {
      fitWeaponToGrip(weapon, selected.owner);
      socket.add(weapon);
    }
    return () => {
      weapon?.removeFromParent();
    };
  }, [model, weapon, isCharacter, heldWeapon, selected.owner]);

  useEffect(() => {
    for (const root of [model, weapon].filter(Boolean))
      root.traverse((object) => {
        if (object.isMesh)
          (Array.isArray(object.material) ? object.material : [object.material]).forEach(
            (material) => {
              material.wireframe = wireframe;
            },
          );
      });
  }, [model, weapon, wireframe]);

  useFrame((state, delta) => {
    const action = actionRef.current;
    if (playing && action) mixer.update(Math.min(delta, 0.1) * speed);
    if (state.clock.elapsedTime - tick.current > 0.1) {
      onTick(action?.time ?? 0);
      tick.current = state.clock.elapsedTime;
    }
  });
  return (
    <>
      <primitive object={model} dispose={null} />
      {skeleton && isCharacter && <primitive object={helper} />}
    </>
  );
}

function Studio(props) {
  const groundY = audit.models.find((model) => model.id === props.asset).bounds.min[1] - 0.025;
  return (
    <Canvas
      shadows={{ type: PCFShadowMap }}
      dpr={[1, 1.75]}
      camera={{ position: [3.4, 2.5, 4.8], fov: 36, near: 0.01, far: 60 }}
      fallback={<p role="alert">WebGL is unavailable in this browser.</p>}
    >
      <color attach="background" args={['#10091d']} />
      <ambientLight intensity={0.8} />
      <hemisphereLight args={['#ebddff', '#332440', 1.2]} />
      <directionalLight
        position={[3, 6, 4]}
        intensity={3}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-3, 3, -3]} intensity={1.7} color="#c37fff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#190d29" roughness={1} />
      </mesh>
      {props.grid && (
        <gridHelper args={[12, 24, '#a45ab0', '#40234f']} position={[0, groundY + 0.005, 0]} />
      )}
      <CameraRig view={props.view} asset={props.asset} rotate={props.rotate} reset={props.reset} />
      <Suspense fallback={null}>
        <Asset {...props} />
      </Suspense>
    </Canvas>
  );
}

export default function ModelPreview() {
  const [owner, setOwner] = useState('fox');
  const [asset, setAsset] = useState('fox');
  const [clip, setClip] = useState('Idle');
  const [playing, setPlaying] = useState(true);
  const [repeat, setRepeat] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [seek, setSeek] = useState({ time: 0, serial: 0 });
  const [view, setView] = useState('Three-quarter');
  const [reset, setReset] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  const [heldWeapon, setHeldWeapon] = useState(true);
  const [grid, setGrid] = useState(true);
  const [rotate, setRotate] = useState(false);
  const [ready, setReady] = useState(false);
  // Stable callbacks prevent mixer/model resets when the timeline updates.
  const onTick = useMemo(() => (value) => setTime(value), []);
  const onReady = useMemo(() => () => setReady(true), []);
  const selected = assets.find((item) => item.id === asset);
  const character = characters.find((item) => item.id === owner);
  const characterAudit = audit.models.find((item) => item.id === owner);
  const model = audit.models.find((item) => item.id === asset);
  const isCharacter = selected.kind === 'character';
  const activeClip = model.clips.find((item) => item.name === clip);
  const duration = activeClip?.duration ?? 0;
  const changeClip = (name) => {
    setClip(name);
    setTime(0);
    setSeek((current) => ({ time: 0, serial: current.serial + 1 }));
  };
  const chooseAsset = (id) => {
    if (id === asset) return;
    setAsset(id);
    setTime(0);
    setReady(false);
    setSeek((current) => ({ time: 0, serial: current.serial + 1 }));
  };
  const chooseCharacter = (id) => {
    setOwner(id);
    chooseAsset(id);
    changeClip('Idle');
    setPlaying(true);
  };
  const toggle = (label, checked, setter) => (
    <label className="kp-check">
      <input type="checkbox" checked={checked} onChange={(event) => setter(event.target.checked)} />
      {label}
    </label>
  );

  return (
    <main className="kp-page neon-page">
      <SynthwaveScene />
      <GameNav current="models" />
      <header className="kp-header">
        <div>
          <p className="kp-eyebrow">KARCZMAGEDDON · ASSET REVIEW</p>
          <h1 className="neon-title">The character lab.</h1>
        </div>
        <span className="kp-badge">
          {characters.length} characters · {TOTAL_CLIPS} clips
        </span>
      </header>
      <nav className="kp-roster" aria-label="Character selection">
        {characters.map((item) => (
          <button
            key={item.id}
            aria-pressed={owner === item.id}
            onClick={() => chooseCharacter(item.id)}
          >
            <img src={portraitUrl(item.id)} alt="" width="512" height="512" />
            <span>
              {item.label}
              <small>{item.role}</small>
            </span>
          </button>
        ))}
      </nav>
      <div className="kp-layout">
        <section className="kp-viewer" aria-label="Interactive model preview">
          <div className="kp-toolbar">
            <div className="kp-segment" aria-label="Model selection">
              {[character.id, ...character.props].map((id) => (
                <button key={id} aria-pressed={asset === id} onClick={() => chooseAsset(id)}>
                  {id === character.id
                    ? `${character.label} character`
                    : assets.find((item) => item.id === id).label}
                </button>
              ))}
            </div>
            <button onClick={() => setReset((value) => value + 1)}>Reset view</button>
          </div>
          <div className="kp-canvas">
            <PreviewError key={asset}>
              <Studio
                {...{
                  asset,
                  clip,
                  playing,
                  speed,
                  repeat,
                  seek,
                  wireframe,
                  skeleton,
                  heldWeapon,
                  onTick,
                  onReady,
                  view,
                  rotate,
                  reset,
                  grid,
                }}
              />
            </PreviewError>
            {!ready && (
              <span className="kp-loading" role="status">
                Loading models…
              </span>
            )}
            <div className="kp-view-caption">
              <strong>
                {view === 'Arena'
                  ? 'Elevated gameplay angle'
                  : view === 'Top'
                    ? 'Overhead silhouette'
                    : 'Model inspection'}
              </strong>
              <span>Drag to orbit · scroll or pinch to zoom</span>
            </div>
          </div>
          <div className="kp-views">
            {VIEWS.map((name) => (
              <button
                key={name}
                aria-pressed={view === name}
                onClick={() => {
                  setView(name);
                  setReset((value) => value + 1);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="kp-playback">
            <button disabled={!activeClip} onClick={() => setPlaying((value) => !value)}>
              {playing ? 'Pause' : 'Play'}
            </button>
            <input
              aria-label="Animation timeline"
              type="range"
              min="0"
              max={duration || 1}
              step="0.005"
              disabled={!activeClip}
              value={Math.min(time, duration)}
              onChange={(event) => {
                const next = Number(event.target.value);
                setPlaying(false);
                setTime(next);
                setSeek((current) => ({ time: next, serial: current.serial + 1 }));
              }}
            />
            <output>
              {time.toFixed(2)} / {duration.toFixed(2)}s
            </output>
            <label>
              Speed{' '}
              <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                <option value="0.25">0.25×</option>
                <option value="0.5">0.5×</option>
                <option value="1">1×</option>
                <option value="1.5">1.5×</option>
              </select>
            </label>
          </div>
        </section>
        <aside className="kp-panel">
          <section>
            <p className="kp-eyebrow">
              {character.label.toUpperCase()} · {character.role.toUpperCase()}
            </p>
            <h2>
              {selected.label}
              {isCharacter ? '' : ' prop'}
            </h2>
            <p>
              {characterAudit.requiredClips.length - characterAudit.missingClips.length} /{' '}
              {characterAudit.requiredClips.length} required character clips present
              {characterAudit.extraClips.length
                ? `, plus ${characterAudit.extraClips.length} extras`
                : ''}
              . {character.review}
            </p>
            <dl className="kp-stats">
              <div>
                <dt>Triangles</dt>
                <dd>{model.triangles.toLocaleString()}</dd>
              </div>
              <div>
                <dt>File size</dt>
                <dd>{(model.bytes / 1024 / 1024).toFixed(2)} MiB</dd>
              </div>
              <div>
                <dt>Joints</dt>
                <dd>{model.joints}</dd>
              </div>
              <div>
                <dt>Materials</dt>
                <dd>{model.materials}</dd>
              </div>
            </dl>
          </section>
          <section>
            <h2>Animation clips</h2>
            <div className="kp-clips">
              <button
                disabled={!isCharacter}
                aria-pressed={clip === 'RestPose'}
                onClick={() => changeClip('RestPose')}
              >
                Rest pose
              </button>
              {characterAudit.clips.map((item) => (
                <button
                  key={item.name}
                  disabled={!isCharacter}
                  aria-pressed={clip === item.name}
                  onClick={() => changeClip(item.name)}
                >
                  {item.name}
                  <small>{item.duration.toFixed(2)}s</small>
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2>Inspection tools</h2>
            <div className="kp-checks">
              {toggle('Wireframe', wireframe, setWireframe)}
              {toggle('Show skeleton', skeleton, setSkeleton)}
              {toggle('Hold matching weapon', heldWeapon, setHeldWeapon)}
              {toggle('Repeat clip', repeat, setRepeat)}
              {toggle('Show ground grid', grid, setGrid)}
              {toggle('Auto orbit', rotate, setRotate)}
            </div>
            <p className="kp-note">
              Krecik and Janosik use adjusted forward grips and two-arm poses. Unarmed Janosik clips
              hide the axe; Rest pose shows the original unarmed bind pose. Projectile release and
              gameplay effects are not simulated. Grid squares are 0.5 units.
            </p>
          </section>
          <section className="kp-findings">
            <h2>Review notes</h2>
            <ul>
              <li>
                Blended weights are present; inspect joints, weapon grips and foot contact in
                motion.
              </li>
              <li>Check each silhouette from Arena and Top views.</li>
              <li>
                This lab previews asset clips. Use arena practice to test working skills, leap arcs,
                projectiles and effects.
              </li>
            </ul>
            <details>
              <summary>Clip completeness</summary>
              <p>
                {characterAudit.missingClips.length
                  ? `Missing: ${characterAudit.missingClips.join(' · ')}`
                  : `All ${characterAudit.requiredClips.length} required ${character.label} clips are present.`}
              </p>
            </details>
            <details>
              <summary>File validation</summary>
              {audit.models
                .filter((item) => [owner, ...character.props].includes(item.id))
                .map((item) => (
                  <p key={item.id}>
                    {assets.find((entry) => entry.id === item.id).label}: {item.validation.errors}{' '}
                    errors, {item.validation.warnings} warnings.
                  </p>
                ))}
              <p>Empty hand socket and secondary-grip markers are intentional.</p>
            </details>
          </section>
        </aside>
      </div>
    </main>
  );
}
