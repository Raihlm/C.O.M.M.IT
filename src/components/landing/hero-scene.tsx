"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/* The "commit city": an extruded contribution graph. Dark blocks are days, glowing tiles are
 * commits. A monolith stands for today and a wall of light streams across the timeline.
 * Hover lifts the blocks around the cursor; clicking commits a block and sends out a ripple. */

const CELL = 1;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Block {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  tile: number;
  phase: number;
}

function buildCity(cols: number, rows: number, seed = 11) {
  const rand = mulberry32(seed);
  const blocks: Block[] = [];
  const commits: number[] = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = (i - cols / 2) * CELL + 0.5;
      const z = (j - rows / 2) * CELL + 0.5;
      if (Math.abs(x) < 1.6 && Math.abs(z) < 1.6) continue; // clearing for the monolith
      const r = rand();
      let h = 0.1 + rand() * 0.26;
      if (r > 0.93) h = 0.7 + rand() * 1.3;
      else if (r > 0.78) h = 0.35 + rand() * 0.45;
      const sw = rand() < 0.28 ? 0.16 + rand() * 0.28 : 0.07;
      const sd = rand() < 0.28 ? 0.16 + rand() * 0.28 : 0.07;
      const idx = blocks.length;
      blocks.push({ x, z, w: CELL - sw, d: CELL - sd, h, tile: 0.28 + rand() * 0.4, phase: rand() * Math.PI * 2 });
      if (rand() < 0.085) commits.push(idx);
    }
  }
  return { blocks, commits };
}

interface Ripple {
  x: number;
  z: number;
  t0: number;
}

function City({
  blocks,
  initialCommits,
  onCommit,
  reduce,
}: {
  blocks: Block[];
  initialCommits: number[];
  onCommit: () => void;
  reduce: boolean;
}) {
  const blockMesh = useRef<THREE.InstancedMesh>(null);
  const tileMesh = useRef<THREE.InstancedMesh>(null);
  const cursorLight = useRef<THREE.PointLight>(null);
  const hover = useRef<THREE.Vector3 | null>(null);
  const ripples = useRef<Ripple[]>([]);
  // Per-frame simulation state lives in a ref: it is mutated every frame, never rendered.
  const sim = useRef<{ lift: Float32Array; committed: Uint8Array } | null>(null);
  const getSim = () => {
    if (!sim.current || sim.current.lift.length !== blocks.length) {
      const committed = new Uint8Array(blocks.length);
      for (const i of initialCommits) committed[i] = 1;
      sim.current = { lift: new Float32Array(blocks.length), committed };
    }
    return sim.current;
  };
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const clock = useThree((s) => s.clock);

  const blockGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), []);
  const tileGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);

  // Seed instance colours so the attribute exists before the first frame.
  useLayoutEffect(() => {
    const tiles = tileMesh.current;
    if (!tiles) return;
    for (let i = 0; i < blocks.length; i++) tiles.setColorAt(i, color.setRGB(0, 0, 0));
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  }, [blocks, color]);

  useFrame((state, delta) => {
    const bm = blockMesh.current;
    const tm = tileMesh.current;
    if (!bm || !tm) return;
    const t = state.clock.elapsedTime;
    const hp = hover.current;
    const live = ripples.current.filter((r) => t - r.t0 < 2.4);
    ripples.current = live;
    const k = Math.min(1, delta * 7);
    const { lift, committed } = getSim();

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      let target = 0;
      if (hp) {
        const dx = b.x - hp.x;
        const dz = b.z - hp.z;
        target = 0.6 * Math.exp(-(dx * dx + dz * dz) / 2.4);
      }
      for (const r of live) {
        const age = t - r.t0;
        const dist = Math.hypot(b.x - r.x, b.z - r.z);
        const front = age * 7;
        target += 0.75 * Math.exp(-((dist - front) ** 2) / 0.9) * (1 - age / 2.4);
      }
      lift[i] += (target - lift[i]) * k;
      const h = b.h + lift[i];
      dummy.position.set(b.x, 0, b.z);
      dummy.scale.set(b.w, h, b.d);
      dummy.updateMatrix();
      bm.setMatrixAt(i, dummy.matrix);

      if (committed[i]) {
        const s = b.tile * Math.min(b.w, b.d);
        dummy.position.set(b.x, h + 0.004, b.z);
        dummy.scale.set(s, 1, s);
        const pulse = reduce ? 0.85 : 0.62 + 0.38 * Math.sin(t * 1.4 + b.phase);
        const boost = 1 + lift[i] * 2.2;
        color.setRGB(3.4 * pulse * boost, 1.15 * pulse * boost, 0.22 * pulse * boost);
      } else {
        dummy.position.set(b.x, -1, b.z);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
        color.setRGB(0, 0, 0);
      }
      dummy.updateMatrix();
      tm.setMatrixAt(i, dummy.matrix);
      tm.setColorAt(i, color);
    }
    bm.instanceMatrix.needsUpdate = true;
    tm.instanceMatrix.needsUpdate = true;
    if (tm.instanceColor) tm.instanceColor.needsUpdate = true;

    const L = cursorLight.current;
    if (L) {
      const targetIntensity = hp ? 18 : 0;
      L.intensity += (targetIntensity - L.intensity) * k;
      if (hp) L.position.set(hp.x, 1.4, hp.z);
    }
  });

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    hover.current = (hover.current ?? new THREE.Vector3()).copy(e.point);
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < blocks.length; i++) {
      const d = (blocks[i].x - e.point.x) ** 2 + (blocks[i].z - e.point.z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0 && bestD < 2) {
      const { committed } = getSim();
      if (!committed[best]) {
        committed[best] = 1;
        onCommit();
      }
      ripples.current.push({ x: blocks[best].x, z: blocks[best].z, t0: clock.elapsedTime });
    }
  };

  return (
    <group>
      <instancedMesh
        ref={blockMesh}
        args={[blockGeo, undefined, blocks.length]}
        raycast={() => null}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#201d1a" roughness={0.62} metalness={0.32} />
      </instancedMesh>
      <instancedMesh ref={tileMesh} args={[tileGeo, undefined, blocks.length]} raycast={() => null} frustumCulled={false}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      {/* interaction plane */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.25, 0]}
        onPointerMove={onMove}
        onPointerOut={() => (hover.current = null)}
        onClick={onClick}
        visible={false}
      >
        <planeGeometry args={[80, 80]} />
      </mesh>
      <pointLight ref={cursorLight} color="#ff7a2e" intensity={0} distance={5} decay={1.6} />
    </group>
  );
}

function Monolith() {
  return (
    <group>
      <mesh position={[0, 2.2, 0]}>
        <boxGeometry args={[1.5, 4.4, 1.5]} />
        <meshStandardMaterial color="#1b1917" roughness={0.38} metalness={0.55} />
      </mesh>
      <mesh position={[-0.28, 2.15, 0.755]}>
        <boxGeometry args={[0.08, 4.0, 0.02]} />
        <meshBasicMaterial color={[5, 1.9, 0.4]} toneMapped={false} />
      </mesh>
      <mesh position={[0.42, 2.15, 0.755]}>
        <boxGeometry args={[0.045, 4.0, 0.02]} />
        <meshBasicMaterial color={[3.6, 1.3, 0.28]} toneMapped={false} />
      </mesh>
      <mesh position={[0.755, 2.15, -0.25]}>
        <boxGeometry args={[0.02, 4.0, 0.06]} />
        <meshBasicMaterial color={[4.2, 1.5, 0.32]} toneMapped={false} />
      </mesh>
      <mesh position={[0, 4.405, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.9, 0.9]} />
        <meshBasicMaterial color={[2.6, 0.9, 0.18]} toneMapped={false} />
      </mesh>
      <pointLight position={[0.4, 2.6, 2.2]} color="#ff6a1a" intensity={42} distance={12} decay={1.7} />
      <pointLight position={[2.2, 2.0, -0.6]} color="#ff8a3d" intensity={22} distance={9} decay={1.7} />
    </group>
  );
}

const beamVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const beamFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  void main() {
    vec2 uv = vUv;
    float streak = pow(noise(vec2(uv.x * 7.0 - uTime * 1.3, uv.y * 140.0)), 2.6);
    float fine = noise(vec2(uv.x * 38.0 - uTime * 3.6, uv.y * 420.0));
    float vertical = smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.42, uv.y);
    float along = smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.62, uv.x);
    float core = 1.0 - smoothstep(0.0, 0.5, abs(uv.y - 0.3));
    float intensity = (0.32 + streak * 1.55 + fine * 0.3) * vertical * along;
    vec3 deep = vec3(0.55, 0.1, 0.015);
    vec3 orange = vec3(1.0, 0.4, 0.08);
    vec3 hot = vec3(1.0, 0.92, 0.78);
    vec3 col = mix(deep, orange, clamp(intensity, 0.0, 1.0));
    col = mix(col, hot, clamp(core * streak * 1.4, 0.0, 1.0));
    gl_FragColor = vec4(col * intensity * 2.4, clamp(intensity, 0.0, 1.0));
  }
`;

function Beam({
  position,
  rotationY,
  size,
  seed,
  reduce,
}: {
  position: [number, number, number];
  rotationY: number;
  size: [number, number];
  seed: number;
  reduce: boolean;
}) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSeed: { value: seed } }), [seed]);
  useFrame((s) => {
    if (mat.current && !reduce) mat.current.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <mesh position={position} rotation-y={rotationY}>
      <planeGeometry args={size} />
      <shaderMaterial
        ref={mat}
        vertexShader={beamVertex}
        fragmentShader={beamFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

const skyFragment = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float d = distance(vUv, vec2(0.62, 0.02));
    float glow = smoothstep(0.85, 0.0, d);
    vec3 col = mix(vec3(0.02, 0.012, 0.01), vec3(0.42, 0.12, 0.025), pow(glow, 1.8));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function Sky() {
  return (
    <mesh position={[4, 8, -34]}>
      <planeGeometry args={[150, 48]} />
      <shaderMaterial vertexShader={beamVertex} fragmentShader={skyFragment} fog={false} depthWrite={false} />
    </mesh>
  );
}

function Rig({ reduce, mobile }: { reduce: boolean; mobile: boolean }) {
  const camera = useThree((s) => s.camera);
  // Composition: horizon glow behind the headline, monolith to the lower right, beams on both sides.
  const target = useMemo(() => (mobile ? new THREE.Vector3(-1.2, 4.6, -4) : new THREE.Vector3(-4.5, 3.9, -4)), [mobile]);
  const desired = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const px = reduce ? 0 : state.pointer.x;
    const py = reduce ? 0 : state.pointer.y;
    const drift = reduce ? 0 : 1;
    const base = mobile ? [-8, 8.5, 19] : [-10, 7.5, 16];
    desired.set(
      base[0] + Math.sin(t * 0.07) * 1.5 * drift + px * 1.2,
      base[1] + py * 0.7,
      base[2] + Math.cos(t * 0.05) * 0.9 * drift,
    );
    camera.position.lerp(desired, Math.min(1, delta * 1.6));
    camera.lookAt(target);
  });
  return null;
}

export default function HeroScene({
  onCommit,
  onReady,
  paused,
}: {
  onCommit: () => void;
  onReady?: (initialCommits: number) => void;
  paused?: boolean;
}) {
  const [mobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const [reduce] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const city = useMemo(() => (mobile ? buildCity(28, 26) : buildCity(46, 32)), [mobile]);

  useEffect(() => {
    onReady?.(city.commits.length);
  }, [city, onReady]);

  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      dpr={[1, mobile ? 1.5 : 1.75]}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ position: mobile ? [-8, 8.5, 19] : [-10, 7.5, 16], fov: mobile ? 50 : 38, near: 0.1, far: 120 }}
      fallback={<div className="size-full bg-[radial-gradient(ellipse_at_60%_70%,#3a1a0b,#0b0806_60%)]" />}
    >
      <color attach="background" args={["#0a0806"]} />
      <fog attach="fog" args={["#120a06", 12, 40]} />
      <ambientLight intensity={0.35} color="#ffe2cc" />
      <directionalLight position={[-6, 10, 6]} intensity={0.55} color="#ffd9c2" />
      <hemisphereLight args={["#3a2416", "#050403", 0.4]} />
      <Sky />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]}>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#0c0a09" roughness={0.9} />
      </mesh>
      <City blocks={city.blocks} initialCommits={city.commits} onCommit={onCommit} reduce={reduce} />
      <Monolith />
      <Beam position={[13.6, 1.25, 0.25]} rotationY={-0.06} size={[24, 2.6]} seed={1.3} reduce={reduce} />
      <Beam position={[-8.2, 0.9, -7.2]} rotationY={0.62} size={[15, 1.9]} seed={4.1} reduce={reduce} />
      <Rig reduce={reduce} mobile={mobile} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={1.25} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.78} />
        <Vignette offset={0.25} darkness={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
