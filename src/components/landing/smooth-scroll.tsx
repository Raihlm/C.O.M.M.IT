"use client";

import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

/** Buttery scrolling for the landing scrollytelling (Lenis). Honors prefers-reduced-motion. */
export function SmoothScroll() {
  return <ReactLenis root options={{ lerp: 0.1, anchors: true, autoRaf: true, respectReducedMotion: true }} />;
}
