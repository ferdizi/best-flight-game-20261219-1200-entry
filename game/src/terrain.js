// The island of Vesper Cay: one analytic height field shared by the renderer,
// the physics ground check and the minimap, plus the landmarks that make the
// place recognisable from the air (runway, lighthouse, village, harbour).

import { clamp, lerp, seededRandom } from "./config.js";

// Runway 09/27 on the south shore: a flat strip the height field is blended to.
export const RUNWAY = {
  x: -350, z: 1450, length: 980, width: 64, heading: Math.PI / 2, height: 14,
  name: "RWY 09",
};

const PEAKS = [
  { x: -900, z: -700, height: 300, radius: 1250 },
  { x: 650, z: -1050, height: 250, radius: 1050 },
  { x: 150, z: -150, height: 190, radius: 900 },
  { x: -1450, z: 500, height: 150, radius: 800 },
  { x: 1250, z: 250, height: 170, radius: 850 },
  { x: 300, z: 950, height: 90, radius: 700 },
];

export function rawHeightAt(x, z) {
  const shore = Math.hypot(x / 2650, z / 2250);
  let h = -26 + 46 * Math.max(0, 1 - shore * shore);
  for (const peak of PEAKS) {
    const d = Math.hypot(x - peak.x, z - peak.z) / peak.radius;
    if (d < 1.6) h += peak.height * Math.exp(-d * d * 2.1);
  }
  h += 14 * Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6);
  h += 6 * Math.sin(x * 0.006) * Math.sin(z * 0.005 + 2.0);
  return h;
}

function runwayBlend(x, z) {
  // Distance to the runway centreline segment, in metres.
  const dx = Math.sin(RUNWAY.heading);
  const dz = -Math.cos(RUNWAY.heading);
  const px = x - RUNWAY.x;
  const pz = z - RUNWAY.z;
  const along = clamp(px * dx + pz * dz, -RUNWAY.length / 2, RUNWAY.length / 2);
  const cx = RUNWAY.x + dx * along;
  const cz = RUNWAY.z + dz * along;
  const dist = Math.hypot(x - cx, z - cz);
  return clamp(1 - (dist - RUNWAY.width) / 260, 0, 1);
}

export function heightAt(x, z) {
  const h = rawHeightAt(x, z);
  const blend = runwayBlend(x, z);
  return blend > 0 ? lerp(h, RUNWAY.height, blend * blend) : h;
}

export function isOnRunway(x, z) {
  return runwayBlend(x, z) > 0.92 && Math.abs(z - RUNWAY.z) < RUNWAY.width;
}

export function slopeAt(x, z) {
  const e = 26;
  const dx = heightAt(x + e, z) - heightAt(x - e, z);
  const dz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}

// Colour ramp by altitude and steepness: sand, patchwork fields, grass,
// pine, rock and a snowcap only on the highest peak.
export function biomeColor(height, slope, shade, x = 0, z = 0) {
  let base;
  if (height < 1.5) base = [206, 186, 138];
  else if (height < 70 && slope < 0.35) {
    const field = Math.abs(Math.floor(x / 340) * 7 + Math.floor(z / 340) * 13) % 4;
    base = [[104, 172, 92], [142, 188, 96], [88, 158, 86], [176, 192, 104]][field];
  } else if (height < 130) base = [62, 138, 82];
  else if (height < 205) base = [50, 110, 76];
  else if (height < 285) base = [118, 112, 104];
  else base = [232, 238, 244];
  if (slope > 0.55 && height > 30) base = [126, 116, 102];
  const f = clamp(shade, 0.45, 1.25);
  return [
    clamp(Math.round(base[0] * f), 0, 255),
    clamp(Math.round(base[1] * f), 0, 255),
    clamp(Math.round(base[2] * f), 0, 255),
  ];
}

export const LANDMARKS = [
  { type: "lighthouse", x: 1780, z: 1180, name: "South Light" },
  { type: "tower", x: -350, z: 1330, name: "Vesper Tower" },
  { type: "hangar", x: -620, z: 1335, name: "Hangar 1" },
  { type: "hangar", x: -90, z: 1335, name: "Hangar 2" },
  { type: "windmill", x: 980, z: 620, name: "Mill Hill" },
  { type: "beacon", x: -900, z: -700, name: "Mount Vesper" },
];

export function buildVillage() {
  const rand = seededRandom(7411);
  const houses = [];
  for (let i = 0; i < 42; i++) {
    const x = 520 + rand() * 760;
    const z = 1080 + rand() * 420;
    const h = heightAt(x, z);
    if (h < 4 || h > 70) continue;
    houses.push({
      x, z, y: h, w: 26 + rand() * 22, d: 22 + rand() * 18,
      height: 13 + rand() * 12, hue: Math.floor(rand() * 4),
    });
  }
  return houses;
}

export function buildTrees() {
  const rand = seededRandom(1907);
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 340; i++) {
    const x = (rand() - 0.5) * 4600;
    const z = (rand() - 0.5) * 4000;
    const h = heightAt(x, z);
    if (h < 8 || h > 190 || runwayBlend(x, z) > 0.25) continue;
    trees.push({ x, z, y: h, size: 15 + rand() * 17, tone: rand() });
  }
  return trees;
}

export function buildClouds() {
  const rand = seededRandom(5521);
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rand() - 0.5) * 9000,
      y: 660 + rand() * 460,
      z: (rand() - 0.5) * 8000,
      scale: 90 + rand() * 190,
      puffs: 4 + Math.floor(rand() * 4),
      seed: rand() * 100,
    });
  }
  return clouds;
}

export function buildBoats() {
  return [
    { x: 2050, z: 1650, heading: 0.7, name: "MV Petrel" },
    { x: -2300, z: 900, heading: -1.2, name: "SV Alba" },
    { x: 1500, z: -1900, heading: 2.4, name: "FV Coral" },
  ];
}
