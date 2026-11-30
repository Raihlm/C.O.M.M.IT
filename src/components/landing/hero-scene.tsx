"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import type { MotionValue } from "motion/react";
import { ToneMappingMode } from "postprocessing";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

/* REFRACT hero: an isometric monolith grid. A laser enters from the left and, driven by
 * scroll progress, bounces Activity → Knowledge → Cashflow → Audit insight, shifting from
 * amber to violet as it "refracts". Hovering lifts nearby blocks; clicking lights one. */

const CELL = 1;
const BEAM_Y = 2.35;

const PILLARS = [
  { x: -9, z: 2.5, h: 3.4 },
  { x: -3.2, z: -3, h: 4.2 },
  { x: 2.8, z: 2.2, h: 3.6 },
  { x: 8.6, z: -2.4, h: 5.0 },
] as const;
const ENTRY = new THREE.Vector3(-24, BEAM_Y, 7);
/** Scroll windows in which each beam segment (entry→A, A→B, B→C, C→D) is drawn. */
const SEGMENT_WINDOWS: [number, number][] = [
  [0.03, 0.16],
  [0.22, 0.4],
  [0.44, 0.62],
  [0.66, 0.84],
];

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const segmentReveal = (p: number, i: number) => {
  const [a, b] = SEGMENT_WINDOWS[i];
  return smooth(clamp01((p - a) / (b - a)));
};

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
  const lit: number[] = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = (i - cols / 2) * CELL + 0.5;
      const z = (j - rows / 2) * CELL + 0.5;
      if (PILLARS.some((p) => Math.abs(x - p.x) < 1.4 && Math.abs(z - p.z) < 1.4)) continue;
      const r = rand();
      let h = 0.1 + rand() * 0.26;
      if (r > 0.94) h = 0.7 + rand() * 1.2;
      else if (r > 0.78) h = 0.35 + rand() * 0.45;
      const sw = rand() < 0.28 ? 0.16 + rand() * 0.28 : 0.07;
      const sd = rand() < 0.28 ? 0.16 + rand() * 0.28 : 0.07;
      const idx = blocks.length;
      blocks.push({ x, z, w: CELL - sw, d: CELL - sd, h, tile: 0.28 + rand() * 0.4, phase: rand() * Math.PI * 2 });
      if (rand() < 0.075) lit.push(idx);
    }
  }
  return { blocks, lit };
}

interface Ripple {
  x: number;
  z: number;
  t0: number;
}

function City({ blocks, initialLit, onLight, reduce }: { blocks: Block[]; initialLit: number[]; onLight: () => void; reduce: boolean }) {
  const blockMesh = useRef<THREE.InstancedMesh>(null);
  const tileMesh = useRef<THREE.InstancedMesh>(null);
  const cursorLight = useRef<THREE.PointLight>(null);
  const hover = useRef<THREE.Vector3 | null>(null);
  const ripples = useRef<Ripple[]>([]);
  // Per-frame simulation state lives in a ref: it is mutated every frame, never rendered.
  const sim = useRef<{ lift: Float32Array; lit: Uint8Array } | null>(null);
  const getSim = () => {
    if (!sim.current || sim.current.lift.length !== blocks.length) {
      const lit = new Uint8Array(blocks.length);
      for (const i of initialLit) lit[i] = 1;
      sim.current = { lift: new Float32Array(blocks.length), lit };
    }
    return sim.current;
  };
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const clock = useThree((s) => s.clock);
  const blockGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), []);
  const tileGeo = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []);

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
    const { lift, lit } = getSim();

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
        target += 0.75 * Math.exp(-((dist - age * 7) ** 2) / 0.9) * (1 - age / 2.4);
      }
      lift[i] += (target - lift[i]) * k;
      const h = b.h + lift[i];
      dummy.position.set(b.x, 0, b.z);
      dummy.scale.set(b.w, h, b.d);
      dummy.updateMatrix();
      bm.setMatrixAt(i, dummy.matrix);

      if (lit[i]) {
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
      L.intensity += ((hp ? 18 : 0) - L.intensity) * k;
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
      const { lit } = getSim();
      if (!lit[best]) {
        lit[best] = 1;
        onLight();
      }
      ripples.current.push({ x: blocks[best].x, z: blocks[best].z, t0: clock.elapsedTime });
    }
  };

  return (
    <group>
      <instancedMesh ref={blockMesh} args={[blockGeo, undefined, blocks.length]} raycast={() => null} frustumCulled={false}>
        <meshStandardMaterial color="#201d1a" roughness={0.62} metalness={0.32} />
      </instancedMesh>
      <instancedMesh ref={tileMesh} args={[tileGeo, undefined, blocks.length]} raycast={() => null} frustumCulled={false}>
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.25, 0]} onPointerMove={onMove} onPointerOut={() => (hover.current = null)} onClick={onClick} visible={false}>
        <planeGeometry args={[80, 80]} />
      </mesh>
      <pointLight ref={cursorLight} color="#ff7a2e" intensity={0} distance={5} decay={1.6} />
    </group>
  );
}

/* ───────────── pillars (Activity · Knowledge · Cashflow · Audit) ───────────── */
/** Labels are plain DOM nodes owned by the hero; we project the pillar tops to screen
 *  space every frame and move them with a CSS transform (no extra React roots). */
function Pillars({ progress, labelEls }: { progress: MotionValue<number>; labelEls: RefObject<(HTMLDivElement | null)[]> }) {
  const seams = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const scratch = useRef<THREE.Vector3 | null>(null);
  useFrame((state) => {
    const p = progress.get();
    const v = (scratch.current ??= new THREE.Vector3());
    const story = clamp01((p - 0.08) / 0.06);
    PILLARS.forEach((pl, i) => {
      const glow = smooth(clamp01((segmentReveal(p, i) - 0.82) / 0.18));
      const tint = i / (PILLARS.length - 1);
      const r = THREE.MathUtils.lerp(1.0, 0.62, tint);
      const g = THREE.MathUtils.lerp(0.5, 0.42, tint);
      const b = THREE.MathUtils.lerp(0.14, 1.0, tint);
      const k = 0.02 + 0.3 * story + 3.6 * glow;
      seams.current[2 * i]?.color.setRGB(r * k, g * k, b * k);
      seams.current[2 * i + 1]?.color.setRGB(r * k * 0.7, g * k * 0.7, b * k * 0.7);
      const L = lights.current[i];
      if (L) L.intensity = 26 * glow;
      const el = labelEls.current?.[i];
      if (el) {
        v.set(pl.x, pl.h + 0.75, pl.z).project(state.camera);
        const onScreen = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
        // Keep the whole pill inside the frame (narrow screens would clip it at the edges).
        const half = el.offsetWidth / 2 + 10;
        const x = Math.min(Math.max((v.x * 0.5 + 0.5) * state.size.width, half), Math.max(half, state.size.width - half));
        const y = (-v.y * 0.5 + 0.5) * state.size.height;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        el.style.opacity = onScreen ? String(story * (0.38 + 0.62 * glow)) : "0";
      }
    });
  });
  return (
    <group>
      {PILLARS.map((pl, i) => (
        <group key={i} position={[pl.x, 0, pl.z]}>
          <mesh position={[0, pl.h / 2, 0]}>
            <boxGeometry args={[1.3, pl.h, 1.3]} />
            <meshStandardMaterial color="#1b1917" roughness={0.38} metalness={0.55} />
          </mesh>
          <mesh position={[-0.26, pl.h / 2, 0.655]}>
            <boxGeometry args={[0.07, pl.h - 0.4, 0.02]} />
            <meshBasicMaterial ref={(m) => void (seams.current[2 * i] = m)} color="#000000" toneMapped={false} />
          </mesh>
          <mesh position={[0.655, pl.h / 2, -0.2]}>
            <boxGeometry args={[0.02, pl.h - 0.4, 0.06]} />
            <meshBasicMaterial ref={(m) => void (seams.current[2 * i + 1] = m)} color="#000000" toneMapped={false} />
          </mesh>
          <pointLight
            ref={(l) => void (lights.current[i] = l)}
            position={[0.3, BEAM_Y, 1.6]}
            color={i < 2 ? "#ff7a2e" : "#a78bfa"}
            intensity={0}
            distance={9}
            decay={1.7}
          />
        </group>
      ))}
    </group>
  );
}

/* ───────────── the refracting laser ───────────── */
const beamVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const beamFragment = /* glsl */ `
  uniform float uTime;
  uniform float uT0;
  uniform float uT1;
  uniform float uGain;
  uniform float uAlpha;
  varying vec2 vUv;
  void main() {
    float t = mix(uT0, uT1, vUv.y);
    vec3 amber = vec3(1.0, 0.52, 0.16);
    vec3 violet = vec3(0.6, 0.4, 1.0);
    vec3 col = mix(amber, violet, smoothstep(0.05, 0.95, t));
    float pulse = 0.78 + 0.22 * sin(vUv.y * 46.0 - uTime * 11.0);
    gl_FragColor = vec4(col * uGain * pulse, uAlpha);
  }
`;

function Laser({ progress, reduce }: { progress: MotionValue<number>; reduce: boolean }) {
  const points = useMemo(() => [ENTRY, ...PILLARS.map((p) => new THREE.Vector3(p.x, BEAM_Y, p.z))], []);
  const segs = useMemo(
    () =>
      points.slice(0, -1).map((a, i) => {
        const b = points[i + 1];
        const d = new THREE.Vector3().subVectors(b, a);
        return { a, len: d.length(), dir: d.normalize(), rotY: -Math.atan2(b.z - a.z, b.x - a.x) };
      }),
    [points],
  );
  const coreGeo = useMemo(() => new THREE.CylinderGeometry(0.035, 0.035, 1, 10, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), []);
  const haloGeo = useMemo(() => new THREE.CylinderGeometry(0.15, 0.15, 1, 12, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), []);
  const uniforms = useMemo(
    () =>
      segs.map((_, i) => {
        const u = (gain: number, alpha: number) => ({
          uTime: { value: 0 },
          uT0: { value: i / segs.length },
          uT1: { value: (i + 1) / segs.length },
          uGain: { value: gain },
          uAlpha: { value: alpha },
        });
        return { core: u(4.2, 1), halo: u(0.9, 0.35) };
      }),
    [segs],
  );
  const shaders = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const cores = useRef<(THREE.Mesh | null)[]>([]);
  const halos = useRef<(THREE.Mesh | null)[]>([]);
  const head = useRef<THREE.Mesh>(null);
  const headLight = useRef<THREE.PointLight>(null);
  const headColor = useMemo(() => new THREE.Color(), []);

  useFrame((state) => {
    const p = progress.get();
    const time = reduce ? 0 : state.clock.elapsedTime;
    let tip: THREE.Vector3 | null = null;
    let tipT = 0;
    segs.forEach((sg, i) => {
      const r = segmentReveal(p, i);
      const visible = r > 0.001;
      for (const m of [cores.current[i], halos.current[i]]) {
        if (!m) continue;
        m.visible = visible;
        m.scale.x = Math.max(0.0001, sg.len * r);
      }
      for (const sh of [shaders.current[2 * i], shaders.current[2 * i + 1]]) if (sh) sh.uniforms.uTime.value = time;
      if (visible) {
        tip = sg.a.clone().addScaledVector(sg.dir, sg.len * r);
        tipT = (i + r) / segs.length;
      }
    });
    const H = head.current;
    const L = headLight.current;
    if (H && L) {
      const active = tip !== null && p < 0.995;
      H.visible = active;
      if (tip) {
        H.position.copy(tip);
        L.position.copy(tip);
      }
      headColor.setRGB(THREE.MathUtils.lerp(1, 0.62, tipT), THREE.MathUtils.lerp(0.55, 0.42, tipT), THREE.MathUtils.lerp(0.2, 1, tipT));
      L.color.copy(headColor);
      L.intensity = active ? 34 : 0;
      (H.material as THREE.MeshBasicMaterial).color.copy(headColor).multiplyScalar(5);
      const s = 1 + (reduce ? 0 : 0.25 * Math.sin(time * 9));
      H.scale.setScalar(s);
    }
  });

  return (
    <group>
      {segs.map((sg, i) => (
        <group key={i} position={sg.a} rotation-y={sg.rotY}>
          <mesh ref={(m) => void (halos.current[i] = m)} geometry={haloGeo} visible={false}>
            <shaderMaterial
              ref={(m) => void (shaders.current[2 * i + 1] = m)}
              vertexShader={beamVertex}
              fragmentShader={beamFragment}
              uniforms={uniforms[i].halo}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={(m) => void (cores.current[i] = m)} geometry={coreGeo} visible={false}>
            <shaderMaterial
              ref={(m) => void (shaders.current[2 * i] = m)}
              vertexShader={beamVertex}
              fragmentShader={beamFragment}
              uniforms={uniforms[i].core}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <mesh ref={head} visible={false}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>
      <pointLight ref={headLight} intensity={0} distance={8} decay={1.6} />
    </group>
  );
}

/* The ground meets the sky plane at world y = 0, i.e. uv.y = 16/48. Just above that line the
 * sky fades into the (linear) fog colour, so the horizon never shows as a hard edge — tall
 * mobile frames and the sparser mobile city expose it. */
const skyFragment = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float d = distance(vUv, vec2(0.62, 0.02));
    float glow = smoothstep(0.85, 0.0, d);
    vec3 col = mix(vec3(0.02, 0.012, 0.01), vec3(0.42, 0.12, 0.025), pow(glow, 1.8));
    vec3 fogLinear = vec3(0.006, 0.0030, 0.0018); // #120a06
    col = mix(fogLinear, col, smoothstep(0.3333, 0.43, vUv.y));
    gl_FragColor = vec4(col, 1.0);
  }
`;

function Sky() {
  // Drawn after the opaque scene (three sorts opaque meshes by material before depth), so it
  // hides the ground behind it and the horizon sits exactly on the faded y = 0 line.
  return (
    <mesh position={[4, 8, -34]} renderOrder={1}>
      <planeGeometry args={[150, 48]} />
      <shaderMaterial vertexShader={beamVertex} fragmentShader={skyFragment} fog={false} depthWrite={false} />
    </mesh>
  );
}

/* ───────────── camera choreography ───────────── */
const KEYS: { p: number; pos: [number, number, number]; tgt: [number, number, number] }[] = [
  { p: 0.0, pos: [-10, 7.5, 16], tgt: [-4.5, 3.9, -4] },
  { p: 0.18, pos: [-16, 6, 12.5], tgt: [-7.5, 2.1, 0.5] },
  { p: 0.4, pos: [-10, 6.4, 11.8], tgt: [-2.6, 2.1, -1.5] },
  { p: 0.62, pos: [-4, 6.4, 12.6], tgt: [2.6, 2.1, 0.4] },
  { p: 0.84, pos: [2, 7, 12.8], tgt: [7.8, 2.5, -1.4] },
  { p: 1.0, pos: [0.5, 9.4, 19], tgt: [3, 2.6, -1.5] },
];

function Rig({ progress, reduce, mobile }: { progress: MotionValue<number>; reduce: boolean; mobile: boolean }) {
  const camera = useThree((s) => s.camera);
  // Scratch vectors are mutated every frame, so they live in a ref.
  const scratch = useRef<{ pos: THREE.Vector3; tgt: THREE.Vector3; look: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3 } | null>(null);
  useFrame((state, delta) => {
    const v = (scratch.current ??= {
      pos: new THREE.Vector3(),
      tgt: new THREE.Vector3(),
      look: new THREE.Vector3(-4.5, 3.9, -4),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
    });
    const p = progress.get();
    let k = 0;
    while (k < KEYS.length - 2 && p > KEYS[k + 1].p) k++;
    const A = KEYS[k];
    const B = KEYS[k + 1];
    const u = smooth(clamp01((p - A.p) / (B.p - A.p)));
    v.tgt.lerpVectors(v.a.set(...A.tgt), v.b.set(...B.tgt), u);
    v.pos.lerpVectors(v.a.set(...A.pos), v.b.set(...B.pos), u);
    if (mobile) v.pos.sub(v.tgt).multiplyScalar(1.5).add(v.tgt);
    const t = state.clock.elapsedTime;
    const drift = reduce ? 0 : 1;
    v.pos.x += Math.sin(t * 0.07) * 1.2 * drift + (reduce ? 0 : state.pointer.x) * 1.1;
    v.pos.y += (reduce ? 0 : state.pointer.y) * 0.6;
    const ease = Math.min(1, delta * 2.4);
    camera.position.lerp(v.pos, ease);
    v.look.lerp(v.tgt, ease);
    camera.lookAt(v.look);
  });
  return null;
}

export default function HeroScene({
  progress,
  labelEls,
  onLight,
  onReady,
  paused,
}: {
  progress: MotionValue<number>;
  labelEls: RefObject<(HTMLDivElement | null)[]>;
  onLight: () => void;
  onReady?: (initialLit: number) => void;
  paused?: boolean;
}) {
  const [mobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const [reduce] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const city = useMemo(() => (mobile ? buildCity(30, 26) : buildCity(48, 32)), [mobile]);

  useEffect(() => {
    onReady?.(city.lit.length);
  }, [city, onReady]);

  return (
    <Canvas
      frameloop={paused ? "never" : "always"}
      dpr={[1, mobile ? 1.5 : 1.75]}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ position: [-10, 7.5, 16], fov: mobile ? 52 : 38, near: 0.1, far: 120 }}
      fallback={<div className="size-full bg-[radial-gradient(ellipse_at_60%_70%,#3a1a0b,#0b0806_60%)]" />}
    >
      <color attach="background" args={["#0a0806"]} />
      <fog attach="fog" args={["#120a06", 12, 42]} />
      <ambientLight intensity={0.35} color="#ffe2cc" />
      <directionalLight position={[-6, 10, 6]} intensity={0.55} color="#ffd9c2" />
      <hemisphereLight args={["#3a2416", "#050403", 0.4]} />
      <Sky />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]}>
        <planeGeometry args={[160, 160]} />
        <meshStandardMaterial color="#0c0a09" roughness={0.9} />
      </mesh>
      <City blocks={city.blocks} initialLit={city.lit} onLight={onLight} reduce={reduce} />
      <Pillars progress={progress} labelEls={labelEls} />
      <Laser progress={progress} reduce={reduce} />
      <Rig progress={progress} reduce={reduce} mobile={mobile} />
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={1.25} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.78} />
        <Vignette offset={0.25} darkness={0.75} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  );
}
