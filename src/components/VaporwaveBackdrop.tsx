"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";

// Every shader here writes display-ready values and the frame is palette-quantised at the end,
// so colour management would only skew hex colours between materials. Keep values raw.
THREE.ColorManagement.enabled = false;

/*
 * NYC × TOKYO — an 80s night-city backdrop for the Landing & Home screens.
 *
 * Depth layers, far → near:
 *   sky (z -95)        night gradient, pink light-pollution horizon, striped sunset, drifting cloud bands
 *   Tokyo (z -66)      hazy blue megacity: Skytree (cyan-lit), Tocho twin towers, Docomo Yoyogi,
 *                      Shinjuku Park Tower, Mode Gakuen Cocoon + dense filler
 *   Tokyo Tower (z -51) orange neon lattice standing in Manhattan's Lower East Side dip
 *   Manhattan (z -48)  real skyline seen from Brooklyn: One WTC → FiDi → LES dip → ESB, Vanderbilt,
 *                      Chrysler, 432 Park, Citigroup, with lit crowns
 *   waterfront (z -40) low-rise row carrying vertical neon signs (喫茶 = coffee house, 第三 = "the third")
 *   water (y -3)       dark wet grid with perspective-correct neon reflections
 *   rain               1px streaks
 *
 * The whole frame is rendered at ~1/3 resolution, then snapped to a 24-colour night palette with
 * 4×4 ordered dithering and blown up with nearest-neighbour: 8-bit look, a little more colour depth.
 */

const CAM_Y = 1.85;
const CAM_Z = 9.4;
const WATER_Y = -3;

const MANHATTAN_Z = -48;
const MANHATTAN_SCALE: [number, number] = [0.55, 0.95];
const TOKYO_Z = -66;
const TOWER = { x: -2.8, z: -51, h: 11.5, base: 2.0 };
const SKYTREE = { x: 14, h: 24 };
const WATERFRONT_Z = -40;

type Sign = {
  text: string;
  x: number;
  bottom: number;
  color: string;
  hum?: boolean;
};
const SIGNS: Sign[] = [
  { text: "喫茶", x: -11.8, bottom: -2.7, color: "#b8749e" },
  { text: "東京", x: 12.4, bottom: -2.7, color: "#73daca" },
  { text: "第三", x: -24, bottom: -2.8, color: "#d49a62", hum: true },
  { text: "珈琲", x: 25, bottom: -2.6, color: "#c97a82" },
];

const PIXEL_JP_FONT = '"DotGothic16", "Hiragino Kaku Gothic ProN", sans-serif';

// ---------------------------------------------------------------------------------------------
// Shared GLSL
// ---------------------------------------------------------------------------------------------

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

const WORLD_VERTEX_SHADER = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// Sky: night gradient, light-pollution horizon, striped sunset and slow cloud bands crossing it
const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vW;
  ${NOISE_GLSL}

  void main() {
    float h = vW.y + 6.5; // height above the visible water horizon

    vec3 top = vec3(0.006, 0.009, 0.03);
    vec3 mid = vec3(0.02, 0.045, 0.12);
    vec3 col = mix(mid, top, smoothstep(4.0, 70.0, h));

    // Pink city glow sitting on the horizon, with a thin hot amber line right at the water
    col += vec3(0.34, 0.05, 0.22) * exp(-max(h, 0.0) / 10.0) * 0.75;
    col += vec3(0.45, 0.14, 0.05) * exp(-max(h, 0.0) / 2.2) * 0.35;

    // Striped retro sun, low and partly behind both skylines
    vec2 sc = vec2(0.0, 7.4);
    float R = 12.6;
    float r = length(vW.xy - sc);
    float yN = (vW.y - (sc.y - R)) / (2.0 * R);
    vec3 sunCol = mix(vec3(0.95, 0.13, 0.45), vec3(1.0, 0.52, 0.22), smoothstep(0.12, 0.8, yN));
    sunCol = mix(sunCol, vec3(1.0, 0.82, 0.42), smoothstep(0.78, 1.0, yN));
    float stripe = 1.0;
    if (yN < 0.58) {
      float ph = yN * 13.0 + uTime * 0.05;
      float b = fract(ph);
      float th = mix(0.6, 0.06, yN / 0.58);
      stripe = step(th, b);
    }
    float disc = step(r, R);
    col = mix(col, sunCol * 0.86, disc * stripe * 0.9);
    float halo = exp(-max(r - R, 0.0) / 8.0) * 0.22 + exp(-r / 34.0) * 0.08;
    col += vec3(0.62, 0.12, 0.32) * halo * (1.0 - disc);

    // Long thin cloud bands drifting across the sun, lit pink from below
    vec2 q = vec2(vW.x * 0.016 + uTime * 0.0035, vW.y * 0.1);
    float c = fbm(q + vec2(0.0, fbm(q * 1.7) * 0.6));
    float band = smoothstep(0.5, 0.74, c) * smoothstep(-1.0, 7.0, h) * (1.0 - smoothstep(26.0, 50.0, h));
    vec3 cloudCol = mix(vec3(0.015, 0.025, 0.06), vec3(0.3, 0.07, 0.2), exp(-max(h, 0.0) / 13.0));
    col = mix(col, cloudCol, band * 0.88);

    // A few faint stars through the light pollution
    float s = hash21(floor(gl_FragCoord.xy) + 0.37);
    float star = step(0.9965, s);
    float tw = step(0.0, sin(uTime * (0.4 + s * 1.2) + s * 40.0)) * 0.5 + 0.5;
    col += vec3(0.75, 0.85, 1.0) * star * tw * smoothstep(14.0, 30.0, h) * (1.0 - band);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Buildings: world-space window grid, haze and mist rising off the water
const BUILDING_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uBody;
  uniform vec3 uHaze;
  uniform float uHazeAmt;
  uniform float uMist;
  uniform vec3 uWinWarm;
  uniform vec3 uWinCool;
  uniform float uWinDensity;
  uniform float uCoolShare;
  uniform vec2 uCell;
  uniform float uSeed;
  uniform float uTime;
  varying vec3 vW;
  ${NOISE_GLSL}

  void main() {
    float h = vW.y - ${WATER_Y.toFixed(1)};
    vec3 col = uBody;

    // Windows live on the low-res pixel grid: one lit pixel per cell, crisp at any distance
    vec2 g = gl_FragCoord.xy / uCell;
    vec2 cell = floor(g);
    vec2 f = fract(g);
    float r = hash21(cell + uSeed);
    // Lit floors cluster into bands and columns like occupied offices
    float bandBias = vnoise(vec2(cell.x * 0.18 + uSeed, cell.y * 0.35)) * 0.5;
    float box = step(f.x, 0.49) * step(f.y, 0.49);
    // A slow handful of windows switch on and off
    float slow = step(0.997, hash21(cell + floor(uTime * 0.08 + r * 7.0)));
    float lit = step(1.0 - uWinDensity * (0.5 + bandBias * 1.6), r);
    lit = abs(lit - slow) * box * step(0.6, h);
    vec3 wc = mix(uWinWarm, uWinCool, step(1.0 - uCoolShare, hash21(cell + 3.1)));
    float dim = 0.3 + 0.7 * hash21(cell + 9.7);
    col += wc * lit * dim;

    float mist = exp(-max(h, 0.0) * 0.42) * uMist;
    col = mix(col, uHaze, clamp(uHazeAmt + mist, 0.0, 0.92));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const MIST_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  uniform float uHeight;
  varying vec3 vW;
  void main() {
    float h = vW.y - ${WATER_Y.toFixed(1)};
    float a = (1.0 - smoothstep(0.0, uHeight, h)) * uAlpha;
    gl_FragColor = vec4(uColor, a);
  }
`;

function reflectionGlsl(): string {
  // x, source z, half-width at source, strength, colour
  const sources: Array<[number, number, number, number, string]> = [
    [0, -95, 11.5, 0.5, "vec3(1.0, 0.32, 0.42)"], // sun
    [TOWER.x, TOWER.z, 0.9, 0.55, "vec3(1.0, 0.42, 0.16)"], // Tokyo Tower
    [SKYTREE.x, TOKYO_Z, 0.45, 0.35, "vec3(0.25, 0.85, 1.0)"], // Skytree
    ...SIGNS.map((s): [number, number, number, number, string] => {
      const c = new THREE.Color(s.color);
      return [
        s.x,
        WATERFRONT_Z,
        0.9,
        0.55,
        `vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)})`,
      ];
    }),
  ];
  return sources
    .map(
      ([x, z, w, k, c]) =>
        `col += streak(${x.toFixed(2)}, ${z.toFixed(1)}, ${w.toFixed(2)}, rip) * ${c} * ${k.toFixed(2)};`,
    )
    .join("\n    ");
}

// Water: near-black wet surface, faint retro grid, perspective-correct broken neon reflections
const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vW;
  ${NOISE_GLSL}

  float streak(float sx, float sz, float w, float rip) {
    float k = (${CAM_Z.toFixed(1)} - vW.z) / (${CAM_Z.toFixed(1)} - sz);
    float d = (vW.x - sx * k) / (w * k + 0.15);
    float body = exp(-d * d);
    float fromBase = vW.z - max(sz, -48.0);
    float fade = exp(-max(fromBase, 0.0) / 22.0) * step(-1.0, fromBase);
    float broken = step(0.55, rip + 0.3 * sin(vW.z * 5.0 + uTime * 1.4 + vW.x * 2.0));
    return body * fade * broken;
  }

  void main() {
    float dist = length(cameraPosition - vW);
    float rip = vnoise(vec2(vW.x * 0.7, vW.z * 2.6 + uTime * 0.7)) * 0.6
              + vnoise(vec2(vW.x * 2.1, vW.z * 6.0 - uTime * 1.1)) * 0.4;

    vec3 col = vec3(0.006, 0.01, 0.026);

    // Light-pollution glow reflected towards the horizon
    float far = smoothstep(-2.0, -48.0, vW.z);
    col += vec3(0.2, 0.04, 0.14) * far * far * far * (0.3 + 0.3 * rip);

    ${reflectionGlsl()}

    // Slow-drifting retro grid on the water, cyan near, magenta far
    float cellSize = 2.0;
    vec2 coord = vec2(vW.x, vW.z - uTime * 0.6) / cellSize;
    vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(fwidth(coord), vec2(0.0001));
    float lineDist = min(grid.x, grid.y);
    float line = 1.0 - min(lineDist, 1.0);
    float glow = exp(-lineDist * 0.5) * 0.35;
    vec3 lineCol = mix(vec3(0.1, 0.55, 0.85), vec3(0.85, 0.16, 0.55), smoothstep(-6.0, -40.0, vW.z));
    col += lineCol * (line * 0.26 + glow * 0.16) * (0.75 + 0.25 * rip);

    // Haze into the horizon colour
    vec3 fogCol = vec3(0.1, 0.03, 0.09);
    col = mix(col, fogCol, smoothstep(24.0, 60.0, dist) * 0.8);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const BLINK_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uPR;
  varying float vA;
  void main() {
    vA = step(0.55, sin(uTime * 1.3 + aPhase)); // hard on/off, like a real beacon
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPR;
    gl_Position = projectionMatrix * mv;
  }
`;

const BLINK_FRAGMENT_SHADER = /* glsl */ `
  varying float vA;
  void main() {
    if (vA < 0.5) discard;
    gl_FragColor = vec4(1.0, 0.23, 0.28, 1.0);
  }
`;

// ---------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------

type P = [number, number];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Closed silhouette from a left-to-right roofline, dropped below the waterline. */
function shapeFrom(pts: P[], below = -8): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], below);
  for (const [x, y] of pts) s.lineTo(x, y);
  s.lineTo(pts[pts.length - 1][0], below);
  s.closePath();
  return s;
}

/** Mirror a half-profile of [halfWidth, y] (bottom → top, outside → centre) around cx. */
function symmetric(cx: number, half: P[]): P[] {
  const left = half.map(([w, y]) => [cx - w, y] as P);
  const tail = half[half.length - 1][0] === 0 ? half.slice(0, -1) : half;
  const right = [...tail].reverse().map(([w, y]) => [cx + w, y] as P);
  return [...left, ...right];
}

/** Generic towers between two x positions, height tapering away from the centre. */
function fillerTowers(
  seed: number,
  from: number,
  to: number,
  minH: number,
  maxH: number,
  decay: number,
): THREE.Shape[] {
  const rand = seeded(seed);
  const shapes: THREE.Shape[] = [];
  let x = from;
  while (x < to) {
    const w = 1.1 + rand() * 2.6;
    const t = Math.exp(-Math.abs(x + w / 2) / decay);
    const h = minH + (maxH - minH) * (0.35 + 0.65 * rand()) * (0.45 + 0.55 * t);
    const pts: P[] = [
      [x, 0],
      [x, h],
    ];
    const kind = rand();
    if (kind < 0.25) {
      // setback crown
      pts.push(
        [x + w * 0.2, h],
        [x + w * 0.2, h + h * 0.12],
        [x + w * 0.8, h + h * 0.12],
        [x + w * 0.8, h],
      );
    } else if (kind < 0.4) {
      // antenna mast
      const m = x + w * (0.3 + rand() * 0.4);
      pts.push(
        [m - 0.05, h],
        [m - 0.05, h + 1.2 + rand() * 1.6],
        [m + 0.05, h + 1.2 + rand() * 1.6],
        [m + 0.05, h],
      );
    } else if (kind < 0.5) {
      // slanted roof
      pts.push([x + w, h + 0.9]);
    }
    pts.push([x + w, kind < 0.5 && kind >= 0.4 ? h + 0.9 : h], [x + w, 0]);
    shapes.push(shapeFrom(pts));
    x += w + (rand() < 0.3 ? rand() * 0.6 : -0.2);
  }
  return shapes;
}

// Manhattan from Brooklyn, south (left) to north (right), in raw skyline units
const MANHATTAN_PTS: P[] = [
  [-34.0, 1.4],
  [-31.6, 1.4],
  [-31.6, 2.8],
  [-30.0, 2.8],
  [-30.0, 2.1],
  // Battery Park / lower FiDi
  [-28.2, 2.1],
  [-28.2, 4.4],
  [-26.9, 4.4],
  [-26.9, 3.6],
  [-25.8, 3.6],
  [-25.8, 5.4],
  [-24.4, 5.4],
  [-24.4, 4.1],
  // 70 Pine
  [-23.4, 4.1],
  [-23.4, 6.2],
  [-23.0, 6.2],
  [-23.0, 7.1],
  [-22.75, 7.1],
  [-22.7, 7.9],
  [-22.65, 7.1],
  [-22.4, 7.1],
  [-22.4, 6.2],
  [-22.0, 6.2],
  [-22.0, 4.6],
  // 40 Wall St
  [-20.9, 4.6],
  [-20.9, 6.6],
  [-20.5, 7.8],
  [-20.1, 6.6],
  [-20.1, 4.2],
  // 3 & 4 WTC
  [-18.8, 4.2],
  [-18.8, 7.0],
  [-17.4, 7.0],
  [-17.4, 5.6],
  // One World Trade Center
  [-16.4, 5.6],
  [-16.2, 11.4],
  [-15.55, 11.4],
  [-15.5, 14.3],
  [-15.45, 11.4],
  [-14.8, 11.4],
  [-14.6, 5.4],
  // 8 Spruce / Woolworth
  [-13.5, 5.4],
  [-13.5, 6.9],
  [-12.5, 6.9],
  [-12.5, 4.8],
  [-11.4, 4.8],
  [-11.4, 6.2],
  [-11.0, 6.9],
  [-10.6, 6.2],
  [-10.6, 3.6],
  // Chinatown / LES / East Village dip
  [-9.2, 3.6],
  [-9.2, 2.5],
  [-7.6, 2.5],
  [-7.6, 3.1],
  [-6.4, 3.1],
  [-6.4, 2.1],
  [-4.8, 2.1],
  [-4.8, 2.7],
  [-3.5, 2.7],
  [-3.5, 2.3],
  [-2.1, 2.3],
  [-2.1, 3.4],
  [-0.9, 3.4],
  // Flatiron / NoMad
  [-0.9, 4.8],
  [0.3, 4.8],
  [0.3, 3.9],
  [1.4, 3.9],
  [1.4, 5.6],
  [2.6, 5.6],
  [2.6, 4.5],
  // Empire State Building
  [3.6, 4.5],
  [3.6, 6.8],
  [4.1, 6.8],
  [4.1, 9.2],
  [4.55, 9.2],
  [4.55, 11.0],
  [4.95, 11.0],
  [4.95, 11.8],
  [5.18, 11.8],
  [5.25, 14.6],
  [5.32, 11.8],
  [5.55, 11.8],
  [5.55, 11.0],
  [5.95, 11.0],
  [5.95, 9.2],
  [6.4, 9.2],
  [6.4, 6.8],
  [6.9, 6.8],
  [6.9, 4.8],
  // Midtown core
  [8.0, 4.8],
  [8.0, 7.2],
  [9.3, 7.2],
  [9.3, 5.0],
  // One Vanderbilt
  [10.2, 5.0],
  [10.2, 9.4],
  [10.7, 10.6],
  [11.05, 10.6],
  [11.12, 12.2],
  [11.19, 10.6],
  [11.55, 10.6],
  [12.0, 9.4],
  [12.0, 5.1],
  // Chrysler Building
  [12.9, 5.1],
  [12.9, 8.2],
  [13.25, 8.2],
  [13.42, 9.3],
  [13.7, 10.0],
  [13.78, 12.0],
  [13.86, 10.0],
  [14.14, 9.3],
  [14.3, 8.2],
  [14.65, 8.2],
  [14.65, 4.9],
  // 432 Park Ave
  [15.8, 4.9],
  [15.8, 11.6],
  [16.65, 11.6],
  [16.65, 4.7],
  // Citigroup Center
  [17.8, 4.7],
  [17.8, 7.6],
  [19.3, 8.8],
  [19.3, 4.2],
  // UN / East Side
  [20.8, 4.2],
  [20.8, 6.4],
  [22.0, 6.4],
  [22.0, 3.6],
  [23.8, 3.6],
  [23.8, 5.0],
  [25.2, 5.0],
  [25.2, 2.9],
  [27.4, 2.9],
  [27.4, 3.8],
  [29.2, 3.8],
  [29.2, 2.1],
  [31.8, 2.1],
  [31.8, 1.4],
  [34.0, 1.4],
];

const ESB_CROWN: P[] = [
  [4.55, 9.2],
  [4.55, 11.0],
  [4.95, 11.0],
  [4.95, 11.8],
  [5.18, 11.8],
  [5.25, 14.6],
  [5.32, 11.8],
  [5.55, 11.8],
  [5.55, 11.0],
  [5.95, 11.0],
  [5.95, 9.2],
];
const CHRYSLER_CROWN: P[] = [
  [12.9, 8.2],
  [13.25, 8.2],
  [13.42, 9.3],
  [13.7, 10.0],
  [13.78, 12.0],
  [13.86, 10.0],
  [14.14, 9.3],
  [14.3, 8.2],
  [14.65, 8.2],
];

function manhattanToWorld([x, y]: P, z = 0.05): [number, number, number] {
  return [
    x * MANHATTAN_SCALE[0],
    WATER_Y + y * MANHATTAN_SCALE[1],
    MANHATTAN_Z + z,
  ];
}

// Tokyo landmarks in world x, height above water
const SKYTREE_HALF: P[] = [
  [2.0, 0],
  [1.5, 1.5],
  [1.1, 4],
  [0.85, 8],
  [0.7, 12.0],
  [0.7, 12.3],
  [1.15, 12.6],
  [1.15, 13.6],
  [0.62, 13.9],
  [0.55, 16.6],
  [0.82, 16.8],
  [0.82, 17.4],
  [0.4, 17.6],
  [0.32, 19.8],
  [0.12, 20.0],
  [0.12, SKYTREE.h],
];
const TOCHO = {
  x: -19,
  half: [
    [4.2, 0],
    [4.2, 7.8],
    [3.7, 7.8],
    [3.7, 11.2],
    [3.3, 11.2],
    [3.3, 12.4],
    [2.9, 12.4],
    [2.9, 13.1],
    [2.1, 13.1],
    [2.1, 12.4],
    [1.7, 12.4],
    [1.7, 11.2],
    [1.3, 11.2],
    [1.3, 7.8],
    [0, 7.8],
  ] as P[],
};
const DOCOMO = {
  x: 2.6,
  half: [
    [1.6, 0],
    [1.6, 7.0],
    [1.3, 7.0],
    [1.3, 8.4],
    [1.0, 8.4],
    [1.0, 9.7],
    [0.7, 9.7],
    [0.7, 10.5],
    [0.35, 10.5],
    [0.15, 11.2],
    [0.05, 12.8],
  ] as P[],
};

function parkTower(c: number): P[] {
  return [
    [c - 3.6, 0],
    [c - 3.6, 8.0],
    [c - 2.5, 8.8],
    [c - 1.4, 8.0],
    [c - 1.2, 8.0],
    [c - 1.2, 9.2],
    [c - 0.1, 10.0],
    [c + 1.0, 9.2],
    [c + 1.2, 9.2],
    [c + 1.2, 10.2],
    [c + 2.3, 11.0],
    [c + 3.4, 10.2],
    [c + 3.4, 0],
  ];
}

function cocoon(c: number, H = 10.5): P[] {
  const half: P[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const w =
      0.85 * (1 - t) +
      1.25 * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - 0.3 * t) +
      0.12;
    half.push([w, t * H]);
  }
  return symmetric(c, half);
}

// ---------------------------------------------------------------------------------------------
// Scene pieces
// ---------------------------------------------------------------------------------------------

function useClock() {
  const t = useRef(0);
  useFrame((_, d) => {
    t.current += Math.min(d, 0.05);
  });
  return t;
}

/** Size of one art pixel in CSS px: ~280-300 rows of pixels on any screen. */
function pixelSize(height: number): number {
  return Math.min(4, Math.max(2, Math.round(height / 290)));
}

function fovFor(aspect: number): number {
  return aspect < 1 ? 62 : 44;
}

function usePx(): number {
  const h = useThree((s) => s.size.height);
  return pixelSize(h);
}

/** World units per art pixel for a camera-facing plane at the given z. */
function useWorldPerPixel(z: number): number {
  const size = useThree((s) => s.size);
  const fov = fovFor(size.width / Math.max(size.height, 1));
  const cssPerUnit =
    size.height /
    (2 * (CAM_Z - z) * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
  return pixelSize(size.height) / cssPerUnit;
}

function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const portrait = aspect < 1;
    camera.fov = fovFor(aspect);
    camera.aspect = aspect;
    // Lens-shift so the skyline, neon signs and waterline sit cleanly above the compact mobile card
    const target = portrait ? 0.44 : 0.42;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const ndcY = (WATER_Y - CAM_Y) / (CAM_Z - MANHATTAN_Z) / t;
    const frac = (1 - ndcY) / 2;
    camera.setViewOffset(
      size.width,
      size.height,
      0,
      (frac - target) * size.height,
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
  }, [camera, size]);

  return null;
}

function Sky() {
  const t = useClock();
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(() => {
    uniforms.uTime.value = t.current;
  });
  return (
    <mesh position={[0, 20, -95]}>
      <planeGeometry args={[420, 220]} />
      <shaderMaterial
        vertexShader={WORLD_VERTEX_SHADER}
        fragmentShader={SKY_FRAGMENT_SHADER}
        uniforms={uniforms}
        depthWrite={false}
      />
    </mesh>
  );
}

type BuildingLook = {
  body: string;
  haze: string;
  hazeAmt: number;
  mist: number;
  warm: string;
  cool: string;
  density: number;
  coolShare: number;
  cell: [number, number];
  seed: number;
};

function useBuildingMaterial(look: BuildingLook) {
  const t = useClock();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WORLD_VERTEX_SHADER,
        fragmentShader: BUILDING_FRAGMENT_SHADER,
        uniforms: {
          uBody: { value: new THREE.Color(look.body) },
          uHaze: { value: new THREE.Color(look.haze) },
          uHazeAmt: { value: look.hazeAmt },
          uMist: { value: look.mist },
          uWinWarm: { value: new THREE.Color(look.warm) },
          uWinCool: { value: new THREE.Color(look.cool) },
          uWinDensity: { value: look.density },
          uCoolShare: { value: look.coolShare },
          uCell: { value: new THREE.Vector2(...look.cell) },
          uSeed: { value: look.seed },
          uTime: { value: 0 },
        },
      }),
    [look],
  );
  useFrame(() => {
    material.uniforms.uTime.value = t.current;
  });
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

const TOKYO_LOOK: BuildingLook = {
  body: "#0d1a36",
  haze: "#1a2c55",
  hazeAmt: 0.42,
  mist: 0.35,
  warm: "#9fdcff",
  cool: "#ff7fc4",
  density: 0.3,
  coolShare: 0.12,
  cell: [2, 2],
  seed: 31.7,
};

const MANHATTAN_LOOK: BuildingLook = {
  body: "#071027",
  haze: "#14203f",
  hazeAmt: 0.08,
  mist: 0.55,
  warm: "#ffc070",
  cool: "#a8e4ff",
  density: 0.22,
  coolShare: 0.35,
  cell: [2, 2],
  seed: 7.3,
};

const WATERFRONT_LOOK: BuildingLook = {
  body: "#02040a",
  haze: "#0b1430",
  hazeAmt: 0.0,
  mist: 0.25,
  warm: "#ffb35c",
  cool: "#ff5aa8",
  density: 0.12,
  coolShare: 0.2,
  cell: [3, 3],
  seed: 91.1,
};

function TokyoLayer() {
  const px = usePx();
  const material = useBuildingMaterial(TOKYO_LOOK);
  const geometry = useMemo(() => {
    const shapes = [
      ...fillerTowers(11, -130, 130, 3.2, 11.5, 40),
      shapeFrom(symmetric(SKYTREE.x, SKYTREE_HALF)),
      shapeFrom(symmetric(TOCHO.x, TOCHO.half)),
      shapeFrom(symmetric(DOCOMO.x, DOCOMO.half)),
      shapeFrom(parkTower(-31)),
      shapeFrom(cocoon(27)),
    ];
    return new THREE.ShapeGeometry(shapes);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const skytreeOutline = useMemo(
    () =>
      symmetric(SKYTREE.x, SKYTREE_HALF).map(
        ([x, y]) => [x, WATER_Y + y, TOKYO_Z + 0.1] as [number, number, number],
      ),
    [],
  );
  const deckRings = useMemo(() => {
    const rings: Array<[number, number, number]> = [];
    for (const [w, y] of [
      [1.15, 12.9],
      [1.15, 13.3],
      [0.82, 17.1],
    ] as P[]) {
      rings.push(
        [SKYTREE.x - w, WATER_Y + y, TOKYO_Z + 0.1],
        [SKYTREE.x + w, WATER_Y + y, TOKYO_Z + 0.1],
      );
    }
    return rings;
  }, []);

  return (
    <group>
      <mesh
        geometry={geometry}
        material={material}
        position={[0, WATER_Y, TOKYO_Z]}
      />
      {/* Skytree lit in its pale-blue "Iki" scheme */}
      <Line
        points={skytreeOutline}
        color="#4fe3ff"
        lineWidth={px * 3}
        transparent
        opacity={0.12}
      />
      <Line
        points={skytreeOutline}
        color="#7feaff"
        lineWidth={px}
        transparent
        opacity={0.55}
      />
      <Line
        points={deckRings}
        segments
        color="#c9f6ff"
        lineWidth={px}
        transparent
        opacity={0.85}
      />
    </group>
  );
}

function TokyoTower() {
  const px = usePx();
  const { lattice, decks } = useMemo(() => {
    const { x: cx, z, h: H, base } = TOWER;
    const top = 0.86 * H;
    const hw = (y: number) =>
      0.14 + (base - 0.14) * Math.pow(1 - Math.min(y / top, 1), 2.1);
    const levels = [0, 0.13, 0.27, 0.4, 0.46, 0.59, 0.71, 0.79, 0.86].map(
      (f) => f * H,
    );
    const L: Array<[number, number, number]> = [];
    const at = (
      side: number,
      y: number,
      inset = 1,
    ): [number, number, number] => [cx + side * hw(y) * inset, WATER_Y + y, z];
    for (let i = 0; i < levels.length - 1; i++) {
      const a = levels[i];
      const b = levels[i + 1];
      // legs
      L.push(at(-1, a), at(-1, b), at(1, a), at(1, b));
      // cross bracing
      L.push(at(-1, a), at(1, b), at(1, a), at(-1, b));
      // horizontal girders
      L.push(at(-1, b), at(1, b));
    }
    // base arch between the legs
    const archTop = 0.1 * H;
    for (let i = 0; i < 12; i++) {
      const t0 = i / 12;
      const t1 = (i + 1) / 12;
      const px = (t: number) => cx + (t * 2 - 1) * hw(0) * 0.62;
      const py = (t: number) => WATER_Y + archTop * Math.sin(Math.PI * t);
      L.push([px(t0), py(t0), z], [px(t1), py(t1), z]);
    }
    // antenna
    L.push([cx, WATER_Y + top, z], [cx, WATER_Y + H, z]);

    const D: Array<[number, number, number]> = [];
    const box = (y0: number, y1: number, pad: number) => {
      const w0 = hw(y0) + pad;
      const w1 = hw(y1) + pad;
      D.push(
        [cx - w0, WATER_Y + y0, z],
        [cx + w0, WATER_Y + y0, z],
        [cx - w1, WATER_Y + y1, z],
        [cx + w1, WATER_Y + y1, z],
        [cx - w0, WATER_Y + y0, z],
        [cx - w1, WATER_Y + y1, z],
        [cx + w0, WATER_Y + y0, z],
        [cx + w1, WATER_Y + y1, z],
      );
    };
    box(0.4 * H, 0.46 * H, 0.35);
    box(0.705 * H, 0.735 * H, 0.22);
    return { lattice: L, decks: D };
  }, []);

  return (
    <group>
      <Line
        points={lattice}
        segments
        color="#ff5a1f"
        lineWidth={px * 3}
        transparent
        opacity={0.14}
      />
      <Line
        points={lattice}
        segments
        color="#ff7a2e"
        lineWidth={px}
        transparent
        opacity={0.9}
      />
      <Line
        points={decks}
        segments
        color="#ffe2c4"
        lineWidth={px}
        transparent
        opacity={0.95}
      />
    </group>
  );
}

function ManhattanLayer() {
  const px = usePx();
  const material = useBuildingMaterial(MANHATTAN_LOOK);
  const { main, fill } = useMemo(() => {
    const scaled = MANHATTAN_PTS.map(
      ([x, y]) => [x * MANHATTAN_SCALE[0], y * MANHATTAN_SCALE[1]] as P,
    );
    const left = fillerTowers(5, -110, scaled[0][0] + 0.4, 1.2, 6.2, 24).map(
      (s) => s,
    );
    const right = fillerTowers(
      8,
      scaled[scaled.length - 1][0] - 0.4,
      110,
      1.2,
      6.2,
      24,
    );
    return {
      main: new THREE.ShapeGeometry(shapeFrom(scaled)),
      fill: new THREE.ShapeGeometry([...left, ...right]),
    };
  }, []);
  useEffect(
    () => () => {
      main.dispose();
      fill.dispose();
    },
    [main, fill],
  );

  const rim = useMemo(() => MANHATTAN_PTS.map((p) => manhattanToWorld(p)), []);
  const esb = useMemo(
    () => ESB_CROWN.map((p) => manhattanToWorld(p, 0.08)),
    [],
  );
  const chrysler = useMemo(
    () => CHRYSLER_CROWN.map((p) => manhattanToWorld(p, 0.08)),
    [],
  );

  return (
    <group>
      <mesh
        geometry={fill}
        material={material}
        position={[0, WATER_Y, MANHATTAN_Z - 0.4]}
      />
      <mesh
        geometry={main}
        material={material}
        position={[0, WATER_Y, MANHATTAN_Z]}
      />
      {/* Backlit by the pink horizon */}
      <Line
        points={rim}
        color="#ff4fa3"
        lineWidth={px}
        transparent
        opacity={0.6}
      />
      {/* Lit crowns so the landmarks read at night */}
      <Line
        points={esb}
        color="#ff8cc6"
        lineWidth={px * 3}
        transparent
        opacity={0.2}
      />
      <Line
        points={esb}
        color="#ffd9ec"
        lineWidth={px}
        transparent
        opacity={0.9}
      />
      <Line
        points={chrysler}
        color="#bfe9ff"
        lineWidth={px * 3}
        transparent
        opacity={0.18}
      />
      <Line
        points={chrysler}
        color="#f2fbff"
        lineWidth={px}
        transparent
        opacity={0.9}
      />
    </group>
  );
}

function Mist({
  z,
  color,
  alpha,
  height,
}: {
  z: number;
  color: string;
  alpha: number;
  height: number;
}) {
  const uniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(color) },
      uAlpha: { value: alpha },
      uHeight: { value: height },
    }),
    [color, alpha, height],
  );
  return (
    <mesh position={[0, WATER_Y + height / 2, z]}>
      <planeGeometry args={[300, height]} />
      <shaderMaterial
        vertexShader={WORLD_VERTEX_SHADER}
        fragmentShader={MIST_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

const SIGN_CELL = 16; // DotGothic16 is drawn on a 16px grid
const SIGN_PAD = 3;

function signTexels(text: string): [number, number] {
  const n = Array.from(text).length;
  return [SIGN_CELL + SIGN_PAD * 2, n * (SIGN_CELL + 1) - 1 + SIGN_PAD * 2];
}

/** A real pixel-art sign: 1-bit glyphs from a 16px bitmap font, a coloured outline and a lit core. */
function makeSignTexture(text: string, color: string): THREE.CanvasTexture {
  const chars = Array.from(text);
  const [W, H] = signTexels(text);

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = W;
  maskCanvas.height = H;
  const m = maskCanvas.getContext("2d", { willReadFrequently: true })!;
  m.font = `${SIGN_CELL}px ${PIXEL_JP_FONT}`;
  m.textAlign = "center";
  m.textBaseline = "top";
  m.fillStyle = "#fff";
  chars.forEach((ch, i) =>
    m.fillText(ch, Math.round(W / 2), SIGN_PAD + i * (SIGN_CELL + 1)),
  );
  const glyph = m.getImageData(0, 0, W, H).data;
  const on = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < W && y < H && glyph[(y * W + x) * 4 + 3] > 110;

  const c = new THREE.Color(color);
  const tint = c.clone().lerp(new THREE.Color("#ffffff"), 0.72);
  const plate = [12, 8, 26];
  const out = new ImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let rgb = plate;
      const border = x === 1 || y === 1 || x === W - 2 || y === H - 2;
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      if (on(x, y)) rgb = [tint.r * 255, tint.g * 255, tint.b * 255];
      else if (
        on(x - 1, y) ||
        on(x + 1, y) ||
        on(x, y - 1) ||
        on(x, y + 1) ||
        border
      )
        rgb = [c.r * 255, c.g * 255, c.b * 255];
      const o = (y * W + x) * 4;
      out.data[o] = rgb[0];
      out.data[o + 1] = rgb[1];
      out.data[o + 2] = rgb[2];
      out.data[o + 3] = edge ? 0 : 255;
    }
  }
  m.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(maskCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function makeGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function NeonSign({ sign, glowTex }: { sign: Sign; glowTex: THREE.Texture }) {
  const tex = useMemo(() => makeSignTexture(sign.text, sign.color), [sign]);
  useEffect(() => () => tex.dispose(), [tex]);
  const signMat = useRef<THREE.MeshBasicMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const t = useClock();

  // One texel per art pixel at the waterfront's depth
  const unit = useWorldPerPixel(WATERFRONT_Z);
  const [tw, th] = signTexels(sign.text);
  const width = tw * unit;
  const height = th * unit;
  const y = sign.bottom + height / 2;

  useFrame(() => {
    if (!sign.hum) return;
    const time = t.current;
    // Mains hum with a rare tube stutter
    const cyc = (time * 0.11) % 1;
    const stutter = cyc < 0.025 ? (Math.sin(time * 90) > 0 ? 0.2 : 0.9) : 1;
    const v = (0.9 + 0.1 * Math.sin(time * 50)) * stutter;
    if (signMat.current) signMat.current.opacity = v;
    if (glowMat.current) glowMat.current.opacity = 0.5 * v;
  });

  return (
    <group position={[sign.x, y, WATERFRONT_Z + 0.2]}>
      <mesh position={[0, 0, -0.05]} scale={[width * 3.2, height * 1.4, 1]}>
        <planeGeometry />
        <meshBasicMaterial
          ref={glowMat}
          map={glowTex}
          color={sign.color}
          transparent
          opacity={0.5}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial ref={signMat} map={tex} transparent />
      </mesh>
      {/* bracket to the building */}
      <mesh position={[0, -height / 2 - 0.25, -0.02]}>
        <planeGeometry args={[unit * 2, 0.5]} />
        <meshBasicMaterial color="#05060c" />
      </mesh>
    </group>
  );
}

function Waterfront() {
  const material = useBuildingMaterial(WATERFRONT_LOOK);
  const geometry = useMemo(() => {
    const rand = seeded(2024);
    const shapes: THREE.Shape[] = [];
    let x = -110;
    while (x < 110) {
      const w = 1.4 + rand() * 2.8;
      const mid = x + w / 2;
      const nearSign = SIGNS.some((s) => Math.abs(s.x - mid) < w / 2 + 0.6);
      const centre = Math.abs(mid + 1) < 7;
      const maxH = centre ? 1.1 : nearSign ? 2.4 : 3.4;
      const h = 0.5 + rand() * maxH;
      const pts: P[] = [
        [x, 0],
        [x, h],
      ];
      if (rand() < 0.3) pts.push([x + w * 0.5, h + 0.5]);
      if (rand() < 0.25) {
        // rooftop water tank, very New York
        const tx = x + w * (0.2 + rand() * 0.4);
        pts.push(
          [tx, h],
          [tx, h + 0.45],
          [tx + 0.12, h + 0.62],
          [tx + 0.38, h + 0.62],
          [tx + 0.5, h + 0.45],
          [tx + 0.5, h],
        );
      }
      pts.push([x + w, h], [x + w, 0]);
      shapes.push(shapeFrom(pts));
      x += w - 0.1;
    }
    return new THREE.ShapeGeometry(shapes);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const glowTex = useMemo(() => makeGlowTexture(), []);
  useEffect(() => () => glowTex.dispose(), [glowTex]);

  // Signs are rasterised from the bitmap font, so wait for its glyphs (bounded, never blocks the scene)
  const [fontReady, setFontReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const glyphs = SIGNS.map((x) => x.text).join("");
    Promise.race([
      document.fonts.load(`${SIGN_CELL}px "DotGothic16"`, glyphs),
      new Promise((r) => window.setTimeout(r, 2500)),
    ])
      .catch(() => undefined)
      .finally(() => alive && setFontReady(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <group>
      <mesh
        geometry={geometry}
        material={material}
        position={[0, WATER_Y, WATERFRONT_Z]}
      />
      {fontReady &&
        SIGNS.map((s) => <NeonSign key={s.text} sign={s} glowTex={glowTex} />)}
    </group>
  );
}

function Water() {
  const t = useClock();
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(() => {
    uniforms.uTime.value = t.current;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_Y, -20]}>
      <planeGeometry args={[320, 60]} />
      <shaderMaterial
        vertexShader={WORLD_VERTEX_SHADER}
        fragmentShader={WATER_FRAGMENT_SHADER}
        uniforms={uniforms}
      />
    </mesh>
  );
}

function AviationLights() {
  const t = useClock();
  const { positions, phases, sizes } = useMemo(() => {
    const pts: Array<[number, number, number]> = [
      manhattanToWorld([-15.5, 14.4], 0.2),
      manhattanToWorld([5.25, 14.7], 0.2),
      manhattanToWorld([16.2, 11.7], 0.2),
      [SKYTREE.x, WATER_Y + SKYTREE.h + 0.1, TOKYO_Z + 0.2],
      [SKYTREE.x, WATER_Y + 20.1, TOKYO_Z + 0.2],
      [TOCHO.x - 2.5, WATER_Y + 13.2, TOKYO_Z + 0.2],
      [TOCHO.x + 2.5, WATER_Y + 13.2, TOKYO_Z + 0.2],
      [DOCOMO.x, WATER_Y + 12.9, TOKYO_Z + 0.2],
      [TOWER.x, WATER_Y + TOWER.h + 0.05, TOWER.z + 0.2],
    ];
    return {
      positions: new Float32Array(pts.flat()),
      phases: new Float32Array(pts.map((_, i) => i * 1.7)),
      sizes: new Float32Array(pts.map((p) => (p[2] < -60 ? 1 : 2))),
    };
  }, []);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPR: { value: 1 } }),
    [],
  );
  useFrame(() => {
    uniforms.uTime.value = t.current;
  });
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={BLINK_VERTEX_SHADER}
        fragmentShader={BLINK_FRAGMENT_SHADER}
        uniforms={uniforms}
        depthWrite={false}
      />
    </points>
  );
}

function Rain({ count = 260 }: { count?: number }) {
  const ref = useRef<THREE.LineSegments>(null);
  const { positions, speeds } = useMemo(() => {
    const rand = seeded(77);
    const pos = new Float32Array(count * 6);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 50;
      const y = WATER_Y + rand() * 24;
      const z = -32 + rand() * 36;
      const len = 0.35 + rand() * 0.5;
      pos.set([x, y, z, x + len * 0.12, y + len, z], i * 6);
      spd[i] = 16 + rand() * 10;
    }
    return { positions: pos, speeds: spd };
  }, [count]);

  useFrame((_, delta) => {
    const seg = ref.current;
    if (!seg) return;
    const attr = seg.geometry.getAttribute("position") as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    const dt = Math.min(delta, 0.05);
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      const dy = speeds[i] * dt;
      a[o + 1] -= dy;
      a[o + 4] -= dy;
      a[o] -= dy * 0.12;
      a[o + 3] -= dy * 0.12;
      if (a[o + 1] < WATER_Y) {
        const lift = 24;
        a[o + 1] += lift;
        a[o + 4] += lift;
        a[o] += lift * 0.12;
        a[o + 3] += lift * 0.12;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <lineSegments ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        color="#7fa8ff"
        transparent
        opacity={0.42}
        depthWrite={false}
      />
    </lineSegments>
  );
}

// 24-colour subdued Tokyo Night palette: velvet navies, smooth periwinkle & mint, muted dusk-rose, warm sand
const PALETTE = [
  "#05060b",
  "#0a0d18",
  "#111629",
  "#19213b",
  "#243154",
  "#34497a",
  "#4f6fa8",
  "#7aa2f7",
  "#73daca",
  "#cfe8f5",
  "#140f1e",
  "#261933",
  "#42264a",
  "#683963",
  "#8f527c",
  "#b5749b",
  "#cf9ec0",
  "#3d2119",
  "#703d2a",
  "#a6623d",
  "#cf8c55",
  "#e0b878",
  "#ede4d5",
  "#bd5d67",
];

const POST_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uRes;
  uniform vec3 uPal[${PALETTE.length}];
  varying vec2 vUv;

  float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

  void main() {
    vec2 px = floor(vUv * uRes);
    vec3 c = texture2D(tScene, (px + 0.5) / uRes).rgb;
    c += (bayer4(px) - 0.5) * 0.075;
    vec3 best = uPal[0];
    float bd = 1e9;
    for (int i = 0; i < ${PALETTE.length}; i++) {
      vec3 d = (c - uPal[i]) * vec3(1.0, 1.25, 0.85);
      float dd = dot(d, d);
      if (dd < bd) { bd = dd; best = uPal[i]; }
    }
    gl_FragColor = vec4(best, 1.0);
  }
`;

// CRT + worn-print patina, drawn at full resolution from the quantised low-res frame
const CRT_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tQuant;
  uniform vec2 uRes;
  uniform float uTime;
  varying vec2 vUv;

  float h12(vec2 p) {
    p = fract(p * vec2(443.897, 441.423));
    p += dot(p, p.yx + 19.19);
    return fract((p.x + p.y) * p.x);
  }
  float n12(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  // Gentle tube curvature
  vec2 curve(vec2 uv) {
    uv = uv * 2.0 - 1.0;
    vec2 off = abs(uv.yx) / vec2(9.0, 7.0);
    uv += uv * off * off;
    return uv * 0.5 + 0.5;
  }

  vec3 texel(vec2 uv) {
    return texture2D(tQuant, (floor(uv * uRes) + 0.5) / uRes).rgb;
  }

  void main() {
    vec2 uv = curve(vUv);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // Convergence error: red and blue guns land half an art pixel apart
    float ca = 0.55 / uRes.x;
    vec3 col = vec3(texel(uv + vec2(ca, 0.0)).r, texel(uv).g, texel(uv - vec2(ca, 0.0)).b);

    // Phosphor bloom: soft halo around anything bright (linear taps between texels)
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 0.5236;
      vec2 d = vec2(cos(a), sin(a)) / uRes;
      glow += texture2D(tQuant, uv + d * 2.2).rgb + texture2D(tQuant, uv + d * 5.0).rgb * 0.6;
    }
    glow /= 19.2;
    col += max(glow - 0.16, 0.0) * 0.85;

    // Beam scanlines, one per art-pixel row, brighter colours bloom wider
    float row = fract(uv.y * uRes.y);
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    float beam = mix(0.62, 0.9, lum);
    col *= mix(1.06, beam, smoothstep(0.55, 1.0, row) + smoothstep(0.18, 0.0, row) * 0.5);

    // Aperture grille, very light
    float m = mod(gl_FragCoord.x, 3.0);
    col *= m < 1.0 ? vec3(1.05, 0.96, 0.96) : m < 2.0 ? vec3(0.96, 1.05, 0.96) : vec3(0.96, 0.96, 1.05);

    // Slow rolling refresh band and mains flicker
    float band = smoothstep(0.0, 0.06, fract(uv.y * 0.6 - uTime * 0.045)) * smoothstep(0.16, 0.06, fract(uv.y * 0.6 - uTime * 0.045));
    col *= 1.0 + band * 0.07 + sin(uTime * 60.0) * 0.008;

    // Worn-print patina: lifted blacks, blotchy fade, grain and a little dust
    col = col * 0.93 + vec3(0.018, 0.016, 0.034);
    float wear = n12(uv * vec2(6.0, 9.0)) * 0.6 + n12(uv * vec2(23.0, 31.0)) * 0.4;
    col *= 0.9 + 0.12 * wear;
    col += (h12(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.055;
    float dust = step(0.9993, h12(floor(gl_FragCoord.xy / 2.0) + 3.7));
    col = mix(col, vec3(0.75, 0.72, 0.8), dust * 0.35);

    // Tube vignette
    vec2 v = uv * (1.0 - uv);
    col *= pow(clamp(v.x * v.y * 18.0, 0.0, 1.0), 0.28);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Takes over rendering: scene → low-res target (one texel per art pixel) → palette + dither →
 * CRT pass (curvature, convergence fringing, bloom, scanlines, grille, patina) to the canvas.
 */
function PixelPass() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  const { target, quant, post, crt, postScene, crtScene, postCam } =
    useMemo(() => {
      const target = new THREE.WebGLRenderTarget(1, 1, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
      });
      // Linear filtering so the CRT bloom taps blend; the main CRT sample snaps to texel centres
      const quant = new THREE.WebGLRenderTarget(1, 1, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      });
      const post = new THREE.ShaderMaterial({
        vertexShader: POST_VERTEX_SHADER,
        fragmentShader: POST_FRAGMENT_SHADER,
        uniforms: {
          tScene: { value: target.texture },
          uRes: { value: new THREE.Vector2(1, 1) },
          uPal: { value: PALETTE.map((h) => new THREE.Color(h)) },
        },
        depthTest: false,
        depthWrite: false,
      });
      const crt = new THREE.ShaderMaterial({
        vertexShader: POST_VERTEX_SHADER,
        fragmentShader: CRT_FRAGMENT_SHADER,
        uniforms: {
          tQuant: { value: quant.texture },
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
        },
        depthTest: false,
        depthWrite: false,
      });
      const postScene = new THREE.Scene();
      postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
      const crtScene = new THREE.Scene();
      crtScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crt));
      return {
        target,
        quant,
        post,
        crt,
        postScene,
        crtScene,
        postCam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
      };
    }, []);

  useEffect(() => {
    const px = pixelSize(size.height);
    const w = Math.max(1, Math.ceil(size.width / px));
    const h = Math.max(1, Math.ceil(size.height / px));
    target.setSize(w, h);
    quant.setSize(w, h);
    post.uniforms.uRes.value.set(w, h);
    crt.uniforms.uRes.value.set(w, h);
  }, [size, target, quant, post, crt]);

  useEffect(
    () => () => {
      target.dispose();
      quant.dispose();
      post.dispose();
      crt.dispose();
    },
    [target, quant, post, crt],
  );

  useFrame((_, delta) => {
    crt.uniforms.uTime.value += Math.min(delta, 0.05);
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(quant);
    gl.render(postScene, postCam);
    gl.setRenderTarget(null);
    gl.render(crtScene, postCam);
  }, 1);

  return null;
}

/**
 * NYC × Tokyo 8-bit night backdrop. Falls back to a static CSS night sky under reduced motion.
 */
export default function VaporwaveBackdrop() {
  const [enable3d, setEnable3d] = useState(false);
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!prefersReduced) {
      const id = window.setTimeout(() => setEnable3d(true), 60);
      return () => window.clearTimeout(id);
    }
  }, []);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <>
      <div
        className="night-fallback fixed inset-0 -z-10 overflow-hidden"
        aria-hidden="true"
      >
        {enable3d && (
          <div
            className={`absolute inset-0 transition-opacity duration-[1200ms] ${ready ? "opacity-100" : "opacity-0"}`}
          >
            <Canvas
              flat
              dpr={[1, 2]}
              frameloop={hidden ? "never" : "always"}
              camera={{
                position: [0, CAM_Y, CAM_Z],
                rotation: [0, 0, 0],
                fov: 56,
                near: 0.1,
                far: 220,
              }}
              gl={{ antialias: false, powerPreference: "low-power" }}
              onCreated={() => requestAnimationFrame(() => setReady(true))}
            >
              <CameraRig />
              <PixelPass />
              <Sky />
              <TokyoLayer />
              <Mist z={-58} color="#13234a" alpha={0.75} height={8} />
              <TokyoTower />
              <ManhattanLayer />
              <Mist z={-44} color="#0c1736" alpha={0.7} height={3.2} />
              <Waterfront />
              <Water />
              <AviationLights />
              <Rain />
            </Canvas>
          </div>
        )}
        <div className="night-vignette absolute inset-0" />
      </div>
      {/* The same tube glass over the UI: faint scanlines, grain and edge falloff */}
      <div className="crt-glass" aria-hidden="true" />
    </>
  );
}
