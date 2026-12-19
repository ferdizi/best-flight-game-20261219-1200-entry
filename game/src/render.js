// Software 3D renderer on canvas: a chase / cockpit / tower camera projects
// the low-poly island, ocean, runway, sky rings and landmarks with painter
// sorting, sun shading and distance fog. No library, no network, one file.

import { VIEW, clamp, lerp, css, mixColor, seededRandom } from "./config.js";
import { heightAt, biomeColor, RUNWAY, LANDMARKS } from "./terrain.js";
import { forwardVector } from "./physics.js";

const SUN_DIR = normalize({ x: -0.55, y: 0.62, z: -0.35 });

function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}
function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }

export function makeCamera(plane, mode, time) {
  let pos;
  let look;
  const fwd = forwardVector(plane);
  if (mode === "cockpit") {
    pos = {
      x: plane.x + fwd.x * 6,
      y: plane.y + 3.2,
      z: plane.z + fwd.z * 6,
    };
    look = {
      x: plane.x + fwd.x * 400,
      y: plane.y + fwd.y * 400 - 14,
      z: plane.z + fwd.z * 400,
    };
  } else if (mode === "tower") {
    pos = { x: -350, y: 190, z: 1180 };
    look = { x: plane.x, y: plane.y, z: plane.z };
  } else if (mode === "menu") {
    const a = time * 0.03 + 2.4;
    pos = { x: Math.sin(a) * 2100, y: 560, z: Math.cos(a) * 2100 + 500 };
    look = { x: -200, y: 90, z: 700 };
  } else {
    // Chase: behind and above, easing with bank so the horizon stays honest.
    const back = 46;
    const side = Math.sin(plane.roll) * 10;
    const right = { x: Math.cos(plane.heading), y: 0, z: Math.sin(plane.heading) };
    pos = {
      x: plane.x - fwd.x * back + right.x * side,
      y: plane.y - fwd.y * back + 13,
      z: plane.z - fwd.z * back + right.z * side,
    };
    look = {
      x: plane.x + fwd.x * 260,
      y: plane.y + fwd.y * 260 - 6,
      z: plane.z + fwd.z * 260,
    };
  }
  const forward = normalize({ x: look.x - pos.x, y: look.y - pos.y, z: look.z - pos.z });
  let right = cross(forward, { x: 0, y: 1, z: 0 });
  if (Math.hypot(right.x, right.y, right.z) < 0.001) right = { x: 1, y: 0, z: 0 };
  right = normalize(right);
  const up = cross(right, forward);
  return { pos, forward, right, up };
}

export function toCameraSpace(cam, x, y, z) {
  const d = { x: x - cam.pos.x, y: y - cam.pos.y, z: z - cam.pos.z };
  return { x: dot(d, cam.right), y: dot(d, cam.up), z: dot(d, cam.forward) };
}

export function project(cam, x, y, z) {
  const c = toCameraSpace(cam, x, y, z);
  if (c.z < 2) return null;
  const scale = VIEW.focal / c.z;
  return {
    x: VIEW.width / 2 + c.x * scale,
    y: VIEW.height / 2 - c.y * scale,
    depth: c.z,
    scale,
  };
}

function clipNear(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (a.z > 3) out.push(a);
    if ((a.z > 3) !== (b.z > 3)) {
      const t = (3 - a.z) / (b.z - a.z);
      out.push({
        x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: 3,
      });
    }
  }
  return out;
}

function drawWorldPolygon(ctx, cam, points, fillStyle) {
  const clipped = clipNear(points.map((p) => toCameraSpace(cam, p[0], p[1], p[2])));
  if (clipped.length < 3) return;
  ctx.beginPath();
  clipped.forEach((c, i) => {
    const scale = VIEW.focal / c.z;
    const sx = VIEW.width / 2 + c.x * scale;
    const sy = VIEW.height / 2 - c.y * scale;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

export function drawSky(ctx, sky, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.52, sky.mid);
  grad.addColorStop(0.78, sky.horizon);
  grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Sun disc with a soft halo, placed by projecting a far point along SUN_DIR.
  const sunPoint = project(cam,
    cam.pos.x + SUN_DIR.x * 8000,
    cam.pos.y + SUN_DIR.y * 8000,
    cam.pos.z + SUN_DIR.z * 8000);
  if (sunPoint && sunPoint.x > -300 && sunPoint.x < VIEW.width + 300) {
    const halo = ctx.createRadialGradient(sunPoint.x, sunPoint.y, 10, sunPoint.x, sunPoint.y, 260);
    halo.addColorStop(0, "rgba(255,236,190,0.85)");
    halo.addColorStop(0.25, "rgba(255,205,140,0.35)");
    halo.addColorStop(1, "rgba(255,190,120,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(sunPoint.x - 280, sunPoint.y - 280, 560, 560);
    ctx.beginPath();
    ctx.arc(sunPoint.x, sunPoint.y, 34, 0, Math.PI * 2);
    ctx.fillStyle = sky.sun;
    ctx.fill();
  }
  void time;
}

export function drawOcean(ctx, cam, sky, time) {
  const r = 9500;
  const cx = cam.pos.x;
  const cz = cam.pos.z;
  drawWorldPolygon(ctx, cam, [
    [cx - r, 0, cz - r], [cx + r, 0, cz - r], [cx + r, 0, cz + r], [cx - r, 0, cz + r],
  ], sky.ocean);
  // Sun glitter: short bright dashes scattered on the water, seeded and slow.
  const rand = seededRandom(8842);
  ctx.strokeStyle = "rgba(255,226,170,0.5)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = cx + (rand() - 0.5) * 7000;
    const z = cz + (rand() - 0.5) * 7000;
    if (heightAt(x, z) > 2) continue;
    const p = project(cam, x, 0.5, z);
    if (!p || p.depth > 5200) continue;
    const w = clamp(p.scale * (26 + 14 * Math.sin(time * 1.4 + i)), 2, 46);
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y);
    ctx.lineTo(p.x + w / 2, p.y);
    ctx.stroke();
  }
}

export function drawTerrain(ctx, cam, sky, focus) {
  const step = 115;
  const radius = 3000;
  const originX = Math.round(focus.x / step) * step;
  const originZ = Math.round(focus.z / step) * step;
  const cells = [];
  const heights = new Map();
  const heightCached = (x, z) => {
    const key = `${x},${z}`;
    if (!heights.has(key)) heights.set(key, heightAt(x, z));
    return heights.get(key);
  };
  for (let gx = -radius; gx < radius; gx += step) {
    for (let gz = -radius; gz < radius; gz += step) {
      const x = originX + gx;
      const z = originZ + gz;
      const corners = [
        [x, heightCached(x, z), z],
        [x + step, heightCached(x + step, z), z],
        [x + step, heightCached(x + step, z + step), z + step],
        [x, heightCached(x, z + step), z + step],
      ];
      if (corners.every((c) => c[1] < -4)) continue;
      const centreDepth = toCameraSpace(cam, x + step / 2, 40, z + step / 2).z;
      if (centreDepth < -step) continue;
      cells.push({ corners, depth: centreDepth });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const cell of cells) {
    const [a, b, c, d] = cell.corners;
    drawTerrainTriangle(ctx, cam, sky, a, b, c);
    drawTerrainTriangle(ctx, cam, sky, a, c, d);
  }
}

function drawTerrainTriangle(ctx, cam, sky, a, b, c) {
  const u = { x: b[0] - a[0], y: b[1] - a[1], z: b[2] - a[2] };
  const v = { x: c[0] - a[0], y: c[1] - a[1], z: c[2] - a[2] };
  let normal = normalize(cross(u, v));
  if (normal.y < 0) normal = { x: -normal.x, y: -normal.y, z: -normal.z };
  const centreX = (a[0] + b[0] + c[0]) / 3;
  const centreZ = (a[2] + b[2] + c[2]) / 3;
  const variation = 0.92 + 0.16 * Math.abs(Math.sin(centreX * 0.021 + centreZ * 0.017));
  const shade = (0.62 + 0.55 * Math.max(0, dot(normal, SUN_DIR))) * sky.ambient * variation;
  const avgHeight = (a[1] + b[1] + c[1]) / 3;
  const slope = 1 - normal.y;
  let color = biomeColor(avgHeight, slope, shade, centreX, centreZ);
  const depth = toCameraSpace(cam, (a[0] + b[0] + c[0]) / 3, avgHeight, (a[2] + b[2] + c[2]) / 3).z;
  const fogT = clamp((depth - 1100) / 3400, 0, 0.82);
  if (fogT > 0) color = mixColor(color, sky.fog, fogT);
  drawWorldPolygon(ctx, cam, [a, b, c], css(color));
}

export function drawRunway(ctx, cam, time) {
  const dx = Math.sin(RUNWAY.heading);
  const dz = -Math.cos(RUNWAY.heading);
  const px = Math.cos(RUNWAY.heading);
  const pz = Math.sin(RUNWAY.heading);
  const halfL = RUNWAY.length / 2;
  const halfW = RUNWAY.width / 2;
  const corner = (along, side, lift = 0.6) => [
    RUNWAY.x + dx * along + px * side,
    RUNWAY.height + lift,
    RUNWAY.z + dz * along + pz * side,
  ];
  drawWorldPolygon(ctx, cam, [
    corner(-halfL - 70, -halfW - 26, 0.3), corner(halfL + 70, -halfW - 26, 0.3),
    corner(halfL + 70, halfW + 26, 0.3), corner(-halfL - 70, halfW + 26, 0.3),
  ], "#5d7a52");
  drawWorldPolygon(ctx, cam, [
    corner(-halfL, -halfW), corner(halfL, -halfW), corner(halfL, halfW), corner(-halfL, halfW),
  ], "#333a44");
  // Threshold piano keys, centreline dashes and edge lights.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    drawWorldPolygon(ctx, cam, [
      corner(-halfL + 8, i * 8 - 2.4, 1), corner(-halfL + 62, i * 8 - 2.4, 1),
      corner(-halfL + 62, i * 8 + 2.4, 1), corner(-halfL + 8, i * 8 + 2.4, 1),
    ], "#e8edf2");
  }
  for (let along = -halfL + 110; along < halfL - 60; along += 92) {
    drawWorldPolygon(ctx, cam, [
      corner(along, -2.2, 1), corner(along + 44, -2.2, 1),
      corner(along + 44, 2.2, 1), corner(along, 2.2, 1),
    ], "#f4f7fa");
  }
  for (let along = -halfL; along <= halfL; along += 82) {
    for (const side of [-halfW - 5, halfW + 5]) {
      const p = project(cam, ...corner(along, side, 2));
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(p.scale * 1.7, 1.2, 5), 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9a8";
      ctx.fill();
    }
  }
  // PAPI glidepath lights beside the threshold: two white, two red on path.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, ...corner(-halfL + 30, -halfW - 34 - i * 11, 3));
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.scale * 2.4, 2, 7), 0, Math.PI * 2);
    ctx.fillStyle = i < 2 ? "#ffffff" : "#ff5040";
    ctx.fill();
  }
  void time;
}

export function drawSkyRings(ctx, cam, missionState, time) {
  const rings = missionState.mission.rings;
  if (!rings) return;
  rings.forEach((ring, index) => {
    const [x, y, z] = ring;
    const prev = index === 0 ? [x - 500, y, z] : rings[index - 1];
    const dir = normalize({ x: x - prev[0], y: 0, z: z - prev[2] });
    const side = { x: -dir.z, y: 0, z: dir.x };
    const radius = 52;
    const points = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      points.push(project(cam,
        x + side.x * Math.cos(a) * radius,
        y + Math.sin(a) * radius,
        z + side.z * Math.cos(a) * radius));
    }
    if (points.some((p) => !p)) return;
    const isNext = index === missionState.ringIndex;
    const done = index < missionState.ringIndex;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    const depth = points[0].depth;
    ctx.lineWidth = clamp(520 / depth, 2, isNext ? 13 : 8);
    ctx.strokeStyle = done
      ? "rgba(90,220,150,0.55)"
      : isNext
        ? `rgba(255,${196 + Math.round(30 * Math.sin(time * 5))},64,0.98)`
        : "rgba(170,220,255,0.8)";
    ctx.shadowColor = isNext ? "rgba(255,190,60,0.9)" : "transparent";
    ctx.shadowBlur = isNext ? 18 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (isNext) {
      const centre = project(cam, x, y, z);
      if (centre) {
        ctx.fillStyle = "#fff3d0";
        ctx.font = "bold 17px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`RING ${index + 1}`, centre.x, centre.y - radius * centre.scale - 12);
      }
    }
  });
}

export function drawDropTarget(ctx, cam, target, time) {
  if (!target) return;
  const groundY = Math.max(1, heightAt(target.x, target.z)) + 1.2;
  const rings = [
    [120, "rgba(255,90,70,0.75)"], [78, "rgba(255,255,255,0.85)"],
    [40, "rgba(255,190,60,0.9)"], [14, "rgba(255,80,60,0.95)"],
  ];
  for (const [radius, color] of rings) {
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      points.push([target.x + Math.cos(a) * radius, groundY, target.z + Math.sin(a) * radius]);
    }
    drawWorldPolygon(ctx, cam, points, color);
  }
  // Smoke column so the target reads from kilometres away.
  for (let i = 0; i < 7; i++) {
    const p = project(cam, target.x + Math.sin(time + i) * 8, groundY + 24 + i * 34, target.z);
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.scale * (16 + i * 7), 3, 60), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,120,60,${0.34 - i * 0.035})`;
    ctx.fill();
  }
}

function drawBox(ctx, cam, x, y, z, w, h, d, color, roofColor) {
  const faces = [
    [[x - w, y, z - d], [x + w, y, z - d], [x + w, y + h, z - d], [x - w, y + h, z - d]],
    [[x + w, y, z - d], [x + w, y, z + d], [x + w, y + h, z + d], [x + w, y + h, z - d]],
    [[x - w, y + h, z - d], [x + w, y + h, z - d], [x + w, y + h, z + d], [x - w, y + h, z + d]],
  ];
  drawWorldPolygon(ctx, cam, faces[0], color);
  drawWorldPolygon(ctx, cam, faces[1], shadeHex(color, 0.78));
  drawWorldPolygon(ctx, cam, faces[2], roofColor || shadeHex(color, 1.12));
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function drawLandmarks(ctx, cam, houses, time) {
  const items = [];
  for (const house of houses) {
    const depth = toCameraSpace(cam, house.x, house.y, house.z).z;
    if (depth > 0 && depth < 4200) items.push({ depth, draw: () => {
      const walls = ["#e8dcc4", "#d9b48f", "#c9d6dd", "#e5c9c0"][house.hue];
      drawBox(ctx, cam, house.x, house.y, house.z, house.w / 2, house.height, house.d / 2, walls, "#9a4a38");
    } });
  }
  for (const mark of LANDMARKS) {
    const groundY = Math.max(0, heightAt(mark.x, mark.z));
    const depth = toCameraSpace(cam, mark.x, groundY, mark.z).z;
    if (depth <= 0 || depth > 6500) continue;
    items.push({ depth, draw: () => drawLandmark(ctx, cam, mark, groundY, time) });
  }
  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) item.draw();
}

function drawLandmark(ctx, cam, mark, groundY, time) {
  if (mark.type === "lighthouse") {
    for (let i = 0; i < 5; i++) {
      drawBox(ctx, cam, mark.x, groundY + i * 17, mark.z, 11 - i * 0.8, 17, 11 - i * 0.8,
        i % 2 ? "#f2f2ee" : "#c93b32", i % 2 ? "#f2f2ee" : "#c93b32");
    }
    const lamp = project(cam, mark.x, groundY + 92, mark.z);
    if (lamp) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.2);
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 9, 3, 16), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,240,170,${pulse})`;
      ctx.fill();
    }
  } else if (mark.type === "tower") {
    drawBox(ctx, cam, mark.x, groundY, mark.z, 15, 64, 15, "#cfd8de", "#5a6a76");
    drawBox(ctx, cam, mark.x, groundY + 64, mark.z, 21, 17, 21, "#2c4a63", "#22303c");
  } else if (mark.type === "hangar") {
    drawBox(ctx, cam, mark.x, groundY, mark.z, 62, 30, 44, "#8fa3ad", "#667b87");
    drawBox(ctx, cam, mark.x, groundY, mark.z - 45, 48, 24, 2, "#3d4c57", "#3d4c57");
  } else if (mark.type === "windmill") {
    drawBox(ctx, cam, mark.x, groundY, mark.z, 9, 66, 9, "#e3d9c8", "#8a6a4a");
    const hub = project(cam, mark.x, groundY + 72, mark.z - 12);
    if (hub) {
      ctx.strokeStyle = "#f4efe2";
      ctx.lineWidth = clamp(hub.scale * 3, 2, 7);
      for (let i = 0; i < 4; i++) {
        const a = time * 0.9 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(hub.x + Math.cos(a) * hub.scale * 42, hub.y + Math.sin(a) * hub.scale * 42);
        ctx.stroke();
      }
    }
  } else if (mark.type === "beacon") {
    drawBox(ctx, cam, mark.x, groundY, mark.z, 7, 34, 7, "#d8dde2", "#b03a30");
    const lamp = project(cam, mark.x, groundY + 40, mark.z);
    if (lamp && Math.sin(time * 3.4) > 0.2) {
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 7, 2, 12), 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,80,60,0.95)";
      ctx.fill();
    }
  }
}

export function drawTrees(ctx, cam, trees) {
  const visible = [];
  for (const tree of trees) {
    const depth = toCameraSpace(cam, tree.x, tree.y, tree.z).z;
    if (depth > 30 && depth < 3000) visible.push({ tree, depth });
  }
  visible.sort((a, b) => b.depth - a.depth);
  for (const { tree } of visible) {
    const base = project(cam, tree.x, tree.y, tree.z);
    const top = project(cam, tree.x, tree.y + tree.size, tree.z);
    if (!base || !top) continue;
    const w = clamp(base.scale * tree.size * 0.42, 1, 30);
    ctx.beginPath();
    ctx.moveTo(base.x - w, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + w, base.y);
    ctx.closePath();
    ctx.fillStyle = tree.tone > 0.5 ? "#2f6b3e" : "#3c7d46";
    ctx.fill();
  }
}

export function drawClouds(ctx, cam, clouds, time, stormy) {
  const visible = [];
  for (const cloud of clouds) {
    const driftX = cloud.x + ((time * 9) % 9000);
    const depth = toCameraSpace(cam, driftX > 4500 ? driftX - 9000 : driftX, cloud.y, cloud.z).z;
    if (depth > 120) visible.push({ cloud, depth, x: driftX > 4500 ? driftX - 9000 : driftX });
  }
  visible.sort((a, b) => b.depth - a.depth);
  for (const { cloud, x } of visible) {
    const centre = project(cam, x, cloud.y, cloud.z);
    if (!centre) continue;
    const rand = seededRandom(Math.floor(cloud.seed * 997));
    for (let i = 0; i < cloud.puffs; i++) {
      const ox = (rand() - 0.5) * cloud.scale * 1.7;
      const oy = (rand() - 0.5) * cloud.scale * 0.34;
      const r = clamp(centre.scale * cloud.scale * (0.3 + rand() * 0.3), 4, 190);
      ctx.beginPath();
      ctx.ellipse(centre.x + ox * centre.scale, centre.y + oy * centre.scale,
        r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = stormy ? "rgba(96,108,124,0.6)" : "rgba(255,244,232,0.55)";
      ctx.fill();
    }
  }
}

export function drawBoats(ctx, cam, boats, rescueTarget, time) {
  for (const boat of boats) {
    const isRescue = rescueTarget && Math.abs(boat.x - rescueTarget.x) < 5;
    const bob = Math.sin(time * 1.3 + boat.x) * 1.4;
    const dx = Math.sin(boat.heading);
    const dz = -Math.cos(boat.heading);
    const px = Math.cos(boat.heading);
    const pz = Math.sin(boat.heading);
    const hull = (along, side, lift) => [
      boat.x + dx * along + px * side, lift + bob, boat.z + dz * along + pz * side,
    ];
    drawWorldPolygon(ctx, cam, [
      hull(-46, -11, 2), hull(38, -11, 2), hull(58, 0, 5), hull(38, 11, 2), hull(-46, 11, 2),
    ], isRescue ? "#b8452e" : "#46647a");
    drawBox(ctx, cam, boat.x - dx * 8, 6 + bob, boat.z - dz * 8, 14, 13, 9, "#eef1f3", "#7a8a94");
    if (isRescue) {
      for (let i = 0; i < 8; i++) {
        const p = project(cam, boat.x + Math.sin(time * 1.6 + i * 1.7) * 10,
          26 + i * 36, boat.z + i * 7);
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, clamp(p.scale * (15 + i * 8), 3, 66), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,110,40,${0.4 - i * 0.04})`;
        ctx.fill();
      }
    }
  }
}

export function drawParticles(ctx, cam, particles) {
  for (const p of particles) {
    const s = project(cam, p.x, p.y, p.z);
    if (!s) continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, clamp(s.scale * p.size, 1, 42), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.color},${clamp(p.life, 0, 1) * p.alpha})`;
    ctx.fill();
  }
}

export function drawPlaneShadow(ctx, cam, plane) {
  const groundY = Math.max(0, heightAt(plane.x, plane.z)) + 1;
  const p = project(cam, plane.x, groundY, plane.z);
  if (!p) return;
  const height = Math.max(0, plane.y - groundY);
  const r = clamp(p.scale * 30, 4, 90);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(10,24,32,${clamp(0.42 - height / 900, 0.05, 0.42)})`;
  ctx.fill();
}

export function drawObjectiveMarker(ctx, cam, objective, distanceM, time) {
  if (!objective) return;
  let p = project(cam, objective.x, objective.y, objective.z);
  const behind = !p;
  if (!p) p = { x: VIEW.width / 2, y: 120 };
  const marginX = 90;
  const marginY = 110;
  const x = clamp(p.x, marginX, VIEW.width - marginX);
  const y = clamp(p.y, marginY, VIEW.height - 190);
  const pulse = 1 + Math.sin(time * 5) * 0.12;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = 3;
  const s = 13 * pulse;
  ctx.strokeRect(-s, -s, s * 2, s * 2);
  ctx.restore();
  ctx.fillStyle = "rgba(10,18,30,0.72)";
  const label = `${objective.label} · ${distanceM >= 1000
    ? `${(distanceM / 1000).toFixed(1)} km` : `${Math.round(distanceM)} m`}`;
  ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
  const w = ctx.measureText(label).width + 18;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y + 22, w, 24, 6);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + 38);
  if (behind) {
    ctx.fillStyle = "#ffd34d";
    ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("BEHIND YOU — TURN", x, y - 26);
  }
}
