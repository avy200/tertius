"use client";

import React, { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function VaporGrid() {
  const gridRef = useRef<THREE.GridHelper>(null);
  useFrame((state) => {
    if (!gridRef.current) return;
    // Gentle forward scroll along Z
    gridRef.current.position.z = (state.clock.elapsedTime * 1.4) % 2;
  });

  return (
    <group>
      {/* Retro sunset disc */}
      <mesh position={[0, 2.2, -18]}>
        <circleGeometry args={[5.2, 48]} />
        <meshBasicMaterial color="#ff2e97" transparent opacity={0.75} />
      </mesh>
      {/* Perspective neon grid */}
      <gridHelper
        ref={gridRef}
        args={[60, 40, "#22d3ee", "#a855f7"]}
        position={[0, -1.8, -10]}
      />
      <fog attach="fog" args={["#0c0618", 4, 32]} />
    </group>
  );
}

/**
 * Lazy-loaded vaporwave 3D backdrop for Landing & Waiting/Home screens ONLY.
 * - Caps pixel ratio at 1.5
 * - Pauses when tab is hidden
 * - Falls back to CSS gradient on reduced-motion or WebGL failure
 */
export default function VaporwaveBackdrop() {
  const [enable3d, setEnable3d] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!prefersReduced) {
      // Defer 3D mount until after first paint
      const id = window.setTimeout(() => setEnable3d(true), 120);
      return () => window.clearTimeout(id);
    }
  }, []);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden vapor-grid-fallback" aria-hidden="true">
      {enable3d && (
        <Canvas
          dpr={[1, 1.5]}
          frameloop={hidden ? "never" : "always"}
          camera={{ position: [0, 0.8, 5], fov: 55 }}
          gl={{ antialias: false, powerPreference: "low-power" }}
        >
          <color attach="background" args={["#0c0618"]} />
          <VaporGrid />
        </Canvas>
      )}
      <div className="fixed inset-0 scanlines" />
    </div>
  );
}
