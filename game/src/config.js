// Shared constants for Skyward Sortie: view size, flight limits, sky phases,
// upgrade catalogue and small math helpers every other module leans on.

export const VIEW = { width: 1280, height: 800, focal: 720 };

export const FLIGHT = {
  stallSpeedKt: 52,
  cruiseSpeedKt: 128,
  maxSpeedKt: 196,
  maxAltitudeM: 1500,
  worldRadiusM: 5200,
  turnRate: 0.62,
  pitchRate: 0.5,
  gravityPull: 9.4,
};

export const SKY_PHASES = {
  dawn: {
    name: "Dawn patrol",
    top: "#4a7ab5", mid: "#a8cbe8", horizon: "#ffd9a3", sun: "#fff0c4",
    fog: [250, 214, 168], ocean: "#33809f", oceanDeep: "#22607e", ambient: 1.02,
  },
  noon: {
    name: "Midday",
    top: "#2f6fb4", mid: "#79b6e2", horizon: "#d9eef7", sun: "#fff6d8",
    fog: [205, 231, 244], ocean: "#2277a8", oceanDeep: "#155a82", ambient: 1.05,
  },
  sunset: {
    name: "Golden hour",
    top: "#3a6ea8", mid: "#93b8dc", horizon: "#ffc98a", sun: "#ffe9bb",
    fog: [252, 203, 150], ocean: "#2f7ca6", oceanDeep: "#1d5a80", ambient: 1.08,
  },
  storm: {
    name: "Storm return",
    top: "#2c3547", mid: "#55637a", horizon: "#9aa7b4", sun: "#d8dee6",
    fog: [154, 167, 180], ocean: "#2b4d63", oceanDeep: "#1b3648", ambient: 0.8,
  },
};

export const UPGRADES = [
  { id: "engine", name: "Turbo Engine", icon: "ENG", max: 3, cost: [2, 4, 6],
    blurb: "+14 kt top speed, stronger climb per level" },
  { id: "tank", name: "Long-Range Tank", icon: "FUEL", max: 3, cost: [2, 3, 5],
    blurb: "+35% fuel capacity per level" },
  { id: "armor", name: "Reinforced Frame", icon: "HULL", max: 3, cost: [2, 4, 6],
    blurb: "Hard landings hurt 30% less per level" },
  { id: "wing", name: "High-Lift Wing Kit", icon: "WING", max: 3, cost: [2, 3, 5],
    blurb: "Stall speed -4 kt per level" },
];

export const CONTROLS_TEXT = [
  ["W / S or Up / Down", "pitch nose down / up"],
  ["A / D or Left / Right", "bank and turn"],
  ["Shift / Ctrl or R / F", "throttle up / down"],
  ["Mouse drag", "gentle steering"],
  ["Space", "drop cargo / wheel brake on ground"],
  ["G", "landing gear"],
  ["T", "flaps"],
  ["C", "camera: chase, cockpit, tower"],
  ["H", "scenic photo mode: instruments away"],
  ["P", "pause"],
  ["M", "mute"],
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (rad) => (rad * 180) / Math.PI;
export const rad = (degrees) => (degrees * Math.PI) / 180;

export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function headingDegrees(headingRad) {
  const d = Math.round(((deg(headingRad) % 360) + 360) % 360);
  return d === 0 ? 360 : d;
}

export function compassPoint(headingRad) {
  const points = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return points[Math.round(headingDegrees(headingRad) / 45) % 8];
}

// Deterministic pseudo-random generator so the island, trees and clouds are
// the same for every pilot and every screenshot.
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function mixColor(rgb, target, t) {
  return [
    Math.round(lerp(rgb[0], target[0], t)),
    Math.round(lerp(rgb[1], target[1], t)),
    Math.round(lerp(rgb[2], target[2], t)),
  ];
}

export function css(rgb, alpha = 1) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
