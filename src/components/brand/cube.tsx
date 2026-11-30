import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** CSS 3D glass cube with a molten core — the centre of every orbit. */
export function Cube3D({
  size = 96,
  spinning = true,
  className,
  label = "REFRACT",
  intensity = 1,
}: {
  size?: number;
  spinning?: boolean;
  className?: string;
  label?: string;
  intensity?: number;
}) {
  const half = size / 2;
  const face: CSSProperties = {
    position: "absolute",
    inset: 0,
    border: "1px solid rgba(255, 150, 90, 0.55)",
    background:
      "linear-gradient(145deg, rgba(52,46,40,0.5) 0%, rgba(22,20,18,0.62) 55%, rgba(12,11,10,0.72) 100%)",
    boxShadow: `inset 0 0 ${size * 0.28}px rgba(255,106,26,${0.22 * intensity}), inset 0 0 0 1px rgba(255,255,255,0.03)`,
    backfaceVisibility: "visible",
  };
  const faces: { t: string }[] = [
    { t: `rotateY(0deg) translateZ(${half}px)` },
    { t: `rotateY(90deg) translateZ(${half}px)` },
    { t: `rotateY(180deg) translateZ(${half}px)` },
    { t: `rotateY(-90deg) translateZ(${half}px)` },
    { t: `rotateX(90deg) translateZ(${half}px)` },
    { t: `rotateX(-90deg) translateZ(${half}px)` },
  ];

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size, perspective: size * 9 }} aria-hidden>
      {/* bloom behind the cube (centred with px margins; the animation only scales) */}
      <div
        key={`bloom-${size}`}
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
        style={{
          width: size * 2.2,
          height: size * 2.2,
          marginLeft: -size * 1.1,
          marginTop: -size * 1.1,
          background: `radial-gradient(circle, rgba(255,106,26,${0.34 * intensity}) 0%, rgba(255,106,26,0) 62%)`,
          animation: "core-breathe 5s ease-in-out infinite",
        }}
      />
      {/* molten core, always facing the viewer, seen through the glass faces */}
      <div
        key={`core-${size}`}
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
        style={{
          width: size * 0.5,
          height: size * 0.5,
          marginLeft: -size * 0.25,
          marginTop: -size * 0.25,
          background: "radial-gradient(circle, #fff3e6 0%, #ffb27a 26%, #ff6a1a 52%, rgba(255,106,26,0) 74%)",
          filter: `blur(${size * 0.015}px)`,
          animation: "core-breathe 5s ease-in-out infinite",
        }}
      />
      <div
        className="relative size-full"
        style={{
          transformStyle: "preserve-3d",
          transform: "rotateX(-28deg) rotateY(45deg)",
          animation: spinning ? "spin-slow 22s linear infinite" : undefined,
        }}
      >
        {faces.map((f, i) => (
          <div key={i} style={{ ...face, transform: f.t }} />
        ))}
        {/* Labels sit on their own layers with hidden backfaces so they never read mirrored. */}
        <div style={{ position: "absolute", inset: 0, transform: `rotateY(0deg) translateZ(${half + 0.5}px)`, backfaceVisibility: "hidden" }}>
          <span
            className="absolute inset-x-0 bottom-[14%] text-center font-mono font-medium tracking-[0.2em] text-[#ffd9c2]"
            style={{ fontSize: Math.max(7, size * 0.095) }}
          >
            {label}
          </span>
        </div>
        <div style={{ position: "absolute", inset: 0, transform: `rotateX(90deg) translateZ(${half + 0.5}px)`, backfaceVisibility: "hidden" }}>
          <svg viewBox="0 0 32 32" className="absolute left-[14%] top-[14%]" style={{ width: size * 0.26 }}>
            <path d="M16 5 27 25H5Z" fill="#ffd9c2" opacity="0.9" />
            <path d="M19 15.5 30 11.5" stroke="#ff8a4c" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M19.6 17.4 30 20.5" stroke="#a78bfa" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
}
