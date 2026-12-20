// Heads-up display and screens: airspeed / altitude tapes, compass ribbon,
// throttle-fuel-hull bars, objective checklist, island minimap, warnings,
// the hangar mission board and the debrief results panel.

import {
  VIEW, clamp, headingDegrees, compassPoint, formatClock, UPGRADES, CONTROLS_TEXT,
  LIVERIES, careerFor,
} from "./config.js";
import { heightAt, RUNWAY } from "./terrain.js";
import { altitudeAglM } from "./physics.js";
import { drawPlaneProfile } from "./plane.js";

const PANEL = "rgba(10,20,34,0.78)";
const PANEL_EDGE = "rgba(150,195,235,0.45)";
const INK = "#f2f7fc";
const DIM = "#a9bfd2";
const GOLD = "#ffd34d";

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 12, color = DIM, align = "left", weight = "bold") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px 'Segoe UI', Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, game, time) {
  const { plane, missionState, wind } = game;
  if (game.photoMode) {
    drawScenicHud(ctx, game, time);
    return;
  }
  drawTopBar(ctx, game);
  drawCompassRibbon(ctx, plane);
  drawSpeedTape(ctx, plane);
  drawAltitudeTape(ctx, plane);
  drawSystemsBars(ctx, plane, wind);
  drawChecklist(ctx, missionState);
  drawRadioLog(ctx, game);
  drawMinimap(ctx, game, time);
  drawFlightPathMarker(ctx, plane);
  drawWarnings(ctx, plane, missionState, time);
  if (game.banner && time < game.banner.until) drawBanner(ctx, game.banner.text);
  label(ctx, "W/S pitch · A/D bank · Shift/Ctrl throttle · Space drop/brake · G gear · T flaps · C camera · H scenic · P pause",
    VIEW.width / 2, VIEW.height - 12, 13, "rgba(235,245,255,0.85)", "center", "600");
}

// Scenic photo mode (H): the island gets the frame. Only a slim title
// ribbon, two instrument chips and the next objective stay on screen, so a
// screenshot reads like a poster instead of a dashboard. Warnings still cut
// through, because a pretty stall is still a stall.
function drawScenicHud(ctx, game, time) {
  const { plane, missionState } = game;
  const grad = ctx.createLinearGradient(0, 0, 0, 92);
  grad.addColorStop(0, "rgba(8,18,32,0.72)");
  grad.addColorStop(1, "rgba(8,18,32,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, 92);
  label(ctx, "SKYWARD SORTIE", 28, 42, 27, "#ffffff");
  label(ctx, `${missionState.mission.name}  ·  Vesper Cay`, 30, 68, 15, GOLD, "left", "600");
  label(ctx, `SCORE ${missionState.score}`, VIEW.width - 28, 42, 20, INK, "right");
  label(ctx, `★ ${game.starsBank}`, VIEW.width - 28, 68, 15, GOLD, "right", "600");

  const chip = (x, title, value) => {
    panel(ctx, x, VIEW.height - 74, 148, 52, 12);
    label(ctx, title, x + 16, VIEW.height - 50, 11, DIM);
    label(ctx, value, x + 16, VIEW.height - 28, 21, "#ffffff");
  };
  chip(24, "AIRSPEED", `${Math.round(plane.speedKt)} kt`);
  chip(184, "ALTITUDE", `${Math.round(plane.y)} m`);

  const next = missionState.checklist.find((item) => !item.done);
  if (next) {
    ctx.font = "600 16px 'Segoe UI', Arial, sans-serif";
    const w = ctx.measureText(next.label).width + 64;
    panel(ctx, VIEW.width - 24 - w, VIEW.height - 74, w, 52, 12);
    ctx.beginPath();
    ctx.arc(VIEW.width - w + 4, VIEW.height - 48, 9, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
    label(ctx, next.label, VIEW.width - w + 24, VIEW.height - 42, 16, INK, "left", "600");
  }
  drawWarnings(ctx, plane, missionState, time);
}

function drawTopBar(ctx, game) {
  const { missionState, plane } = game;
  ctx.fillStyle = "rgba(8,16,28,0.82)";
  ctx.fillRect(0, 0, VIEW.width, 56);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 56, VIEW.width, 3);
  label(ctx, "SKYWARD SORTIE", 20, 36, 21, INK);
  label(ctx, missionState.mission.name.toUpperCase(), 252, 36, 17, GOLD);
  label(ctx, `TIME ${formatClock(missionState.elapsed)}`, 560, 36, 16, INK);
  label(ctx, `PAR ${formatClock(missionState.mission.parSeconds)}`, 690, 36, 16, DIM);
  label(ctx, `SCORE ${missionState.score}`, 820, 36, 17, INK);
  label(ctx, `CAMERA ${game.cameraMode.toUpperCase()}`, 980, 36, 15, DIM);
  label(ctx, `★ ${game.starsBank}`, 1210, 36, 19, GOLD, "right");
  void plane;
}

function drawCompassRibbon(ctx, plane) {
  const cx = VIEW.width / 2;
  const y = 66;
  panel(ctx, cx - 190, y, 380, 42, 8);
  const heading = headingDegrees(plane.heading);
  const firstTick = Math.floor((heading - 60) / 15) * 15;
  for (let tick = firstTick; tick <= heading + 60; tick += 15) {
    const value = ((tick % 360) + 360) % 360;
    const x = cx + (tick - heading) * 2.9;
    const major = value % 45 === 0;
    ctx.strokeStyle = major ? GOLD : DIM;
    ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 26);
    ctx.lineTo(x, y + (major ? 12 : 19));
    ctx.stroke();
    if (major) {
      const names = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
      label(ctx, names[value] || String(value), x, y + 15, 12, INK, "center");
    }
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 42);
  ctx.lineTo(cx + 7, y + 42);
  ctx.lineTo(cx, y + 31);
  ctx.closePath();
  ctx.fill();
  label(ctx, `HDG ${String(heading).padStart(3, "0")}° ${compassPoint(plane.heading)}`,
    cx + 252, y + 28, 16, INK, "left");
}

function drawTape(ctx, x, title, value, unit, step, dangerBelow, dangerAbove) {
  const y = 170;
  const h = 330;
  panel(ctx, x, y, 76, h, 10);
  label(ctx, title, x + 38, y + 24, 11.5, DIM, "center");
  const centreY = y + h / 2 + 8;
  const pxPerUnit = 1.55;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 34, 68, h - 44, 8);
  ctx.clip();
  const first = Math.floor((value - 110) / step) * step;
  for (let v = first; v < value + 120; v += step) {
    if (v < 0) continue;
    const ty = centreY - (v - value) * pxPerUnit;
    const danger = (dangerBelow !== null && v < dangerBelow)
      || (dangerAbove !== null && v > dangerAbove);
    ctx.strokeStyle = danger ? "#ff6a55" : "rgba(200,222,242,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, ty);
    ctx.lineTo(x + 30, ty);
    ctx.stroke();
    label(ctx, String(v), x + 66, ty + 5, 14, danger ? "#ff9a88" : INK, "right", "600");
  }
  ctx.restore();
  // Current value bug.
  ctx.beginPath();
  ctx.roundRect(x - 4, centreY - 21, 84, 42, 8);
  ctx.fillStyle = "#0d2c46";
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  label(ctx, String(Math.round(value)), x + 38, centreY + 3, 24, "#ffffff", "center");
  label(ctx, unit, x + 38, centreY + 18, 10.5, GOLD, "center");
}

function drawSpeedTape(ctx, plane) {
  drawTape(ctx, 16, "AIRSPEED", plane.speedKt, "KNOTS", 20, 58, 185);
}

function drawAltitudeTape(ctx, plane) {
  drawTape(ctx, VIEW.width - 92, "ALTITUDE", plane.y, "METRES", 50, null, null);
  const agl = Math.max(0, Math.round(altitudeAglM(plane)));
  panel(ctx, VIEW.width - 108, 512, 92, 46, 8);
  label(ctx, "ABOVE GROUND", VIEW.width - 62, 531, 10.5, DIM, "center");
  label(ctx, `${agl} m`, VIEW.width - 62, 551, 18, agl < 60 ? "#ff9a88" : INK, "center");
}

function drawSystemsBars(ctx, plane, wind) {
  const x = 16;
  const y = VIEW.height - 196;
  panel(ctx, x, y, 252, 168, 10);
  label(ctx, "AIRCRAFT SYSTEMS", x + 14, y + 24, 12, DIM);
  const rows = [
    ["THROTTLE", plane.throttle * 100, "#6ac8ff", `${Math.round(plane.throttle * 100)}%`],
    ["FUEL", plane.fuel, plane.fuel < 22 ? "#ff5040" : "#58e08a", `${Math.round(plane.fuel)}%`],
    ["HULL", 100 - plane.damage, plane.damage > 55 ? "#ff5040" : "#ffd34d",
      `${Math.round(100 - plane.damage)}%`],
  ];
  rows.forEach(([name, value, color, text], i) => {
    const ry = y + 44 + i * 34;
    label(ctx, name, x + 14, ry + 5, 12.5, INK);
    ctx.beginPath();
    ctx.roundRect(x + 92, ry - 8, 104, 15, 5);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + 92, ry - 8, 104 * clamp(value / 100, 0, 1), 15, 5);
    ctx.fillStyle = color;
    ctx.fill();
    label(ctx, text, x + 204, ry + 5, 13, INK);
  });
  const gearText = plane.gearDown ? "GEAR DOWN" : "GEAR UP";
  const flapText = ["FLAPS UP", "FLAPS 1", "FLAPS 2"][plane.flaps];
  label(ctx, gearText, x + 14, y + 152, 13, plane.gearDown ? "#58e08a" : DIM);
  label(ctx, flapText, x + 112, y + 152, 13, plane.flaps ? GOLD : DIM);
  label(ctx, `WIND ${Math.abs(Math.round(wind.kt))} kt`, x + 190, y + 152, 12.5, DIM);
}

function drawChecklist(ctx, missionState) {
  const x = VIEW.width - 432;
  const y = 122;
  panel(ctx, x, y, 302, 44 + missionState.checklist.length * 30, 10);
  label(ctx, "OBJECTIVES", x + 16, y + 26, 13, GOLD);
  missionState.checklist.forEach((item, i) => {
    const iy = y + 56 + i * 30;
    ctx.beginPath();
    ctx.arc(x + 24, iy - 5, 9, 0, Math.PI * 2);
    ctx.fillStyle = item.done ? "#58e08a" : "rgba(255,255,255,0.14)";
    ctx.fill();
    if (item.done) label(ctx, "✓", x + 24, iy, 13, "#0c2416", "center");
    label(ctx, item.label, x + 44, iy, 15.5, item.done ? "#9fe8bb" : INK, "left", "600");
  });
}

// Tower radio: the last three calls, newest bright. The island talks back
// as you fly, so a sortie reads as a story, not just a score ticking up.
function drawRadioLog(ctx, game) {
  const lines = (game.radio || []).slice(-3);
  if (!lines.length) return;
  const x = 16;
  const y = 504;
  panel(ctx, x, y, 356, 28 + lines.length * 22, 10);
  label(ctx, "◉ TOWER 118.10", x + 14, y + 21, 12, "#7fe0a8");
  if (game.patrol) {
    label(ctx, `PATROL: ${game.patrol.name.toUpperCase()}`,
      x + 342, y + 21, 11.5, GOLD, "right");
  }
  lines.forEach((line, i) => {
    const fresh = i === lines.length - 1;
    label(ctx, line, x + 14, y + 44 + i * 22, 13.5,
      fresh ? INK : DIM, "left", fresh ? "bold" : "600");
  });
}

function drawMinimap(ctx, game, time) {
  const { plane, missionState } = game;
  const x = VIEW.width - 232;
  const y = VIEW.height - 238;
  const w = 216;
  const h = 196;
  panel(ctx, x, y, w, h, 10);
  label(ctx, "VESPER CAY", x + 14, y + 22, 12, DIM);
  label(ctx, "N ↑", x + w - 14, y + 22, 12, GOLD, "right");
  const mapX = (wx) => x + 12 + ((wx + 3200) / 6400) * (w - 24);
  const mapY = (wz) => y + 34 + ((wz + 2700) / 5400) * (h - 48);
  // Island blob from the same height field the world uses.
  for (let gx = -3000; gx <= 3000; gx += 170) {
    for (let gz = -2500; gz <= 2500; gz += 170) {
      const height = heightAt(gx, gz);
      if (height < 1) continue;
      ctx.fillStyle = height > 210 ? "#a8b39a" : height > 110 ? "#5d9663"
        : height > 45 ? "#4d8a58" : "#86ba72";
      ctx.beginPath();
      ctx.arc(mapX(gx), mapY(gz), 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = "#e8edf2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(RUNWAY.x - 490), mapY(RUNWAY.z));
  ctx.lineTo(mapX(RUNWAY.x + 490), mapY(RUNWAY.z));
  ctx.stroke();
  const objective = game.objective;
  if (objective) {
    const pulse = 4 + Math.sin(time * 5) * 1.6;
    ctx.beginPath();
    ctx.arc(mapX(objective.x), mapY(objective.z), pulse + 3, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  if (missionState.mission.rings) {
    missionState.mission.rings.forEach((ring, i) => {
      ctx.beginPath();
      ctx.arc(mapX(ring[0]), mapY(ring[2]), 3.4, 0, Math.PI * 2);
      ctx.fillStyle = i < missionState.ringIndex ? "#58e08a"
        : i === missionState.ringIndex ? GOLD : "rgba(200,230,255,0.8)";
      ctx.fill();
    });
  }
  // Aircraft arrow.
  ctx.save();
  ctx.translate(mapX(plane.x), mapY(plane.z));
  ctx.rotate(plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(6, 8);
  ctx.lineTo(0, 4);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#e4572e";
  ctx.lineWidth = 2;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFlightPathMarker(ctx, plane) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.44 - plane.pitch * 160;
  ctx.strokeStyle = "rgba(140,255,190,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 15, cy);
  ctx.moveTo(cx + 15, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.moveTo(cx, cy - 15);
  ctx.lineTo(cx, cy - 26);
  ctx.stroke();
  const vs = plane.verticalMs;
  label(ctx, `${vs >= 0 ? "+" : ""}${vs.toFixed(1)} m/s`, cx + 44, cy + 5, 13,
    Math.abs(vs) > 6 ? "#ff9a88" : "#9fe8bb", "left", "600");
}

function drawWarnings(ctx, plane, missionState, time) {
  const warnings = [];
  if (plane.stalled) warnings.push(["⚠ STALL — NOSE DOWN, ADD POWER", "#ff5040"]);
  if (plane.fuel < 22 && plane.fuel > 0) warnings.push(["LOW FUEL — HEAD FOR RWY 09", "#ffb04d"]);
  if (plane.fuel <= 0) warnings.push(["ENGINE STARVED — GLIDE TO THE STRIP", "#ff5040"]);
  if (!plane.gearDown && altitudeAglM(plane) < 90 && plane.airborne
    && missionState.landed === false && plane.verticalMs < -1) {
    warnings.push(["GEAR UP — PRESS G BEFORE TOUCHDOWN", "#ffb04d"]);
  }
  if (plane.damage > 70) warnings.push(["HULL CRITICAL — LAND GENTLY, NOW", "#ff5040"]);
  warnings.slice(0, 2).forEach(([text, color], i) => {
    if (Math.sin(time * 7) < -0.55 && i === 0) return;
    const y = 128 + i * 44;
    ctx.font = "bold 19px 'Segoe UI', Arial, sans-serif";
    const w = ctx.measureText(text).width + 36;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - w / 2, y, w, 36, 8);
    ctx.fillStyle = "rgba(60,10,8,0.82)";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, text, VIEW.width / 2, y + 24, 19, color, "center");
  });
}

function drawBanner(ctx, text) {
  ctx.font = "bold 30px 'Segoe UI', Arial, sans-serif";
  const w = ctx.measureText(text).width + 56;
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - w / 2, 156, w, 54, 12);
  ctx.fillStyle = "rgba(10,34,24,0.88)";
  ctx.fill();
  ctx.strokeStyle = "#58e08a";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  label(ctx, text, VIEW.width / 2, 192, 30, "#c9f5da", "center");
}

// ---- Hangar / mission board -------------------------------------------------

export function menuLayout() {
  const cards = [];
  for (let i = 0; i < 8; i++) {
    cards.push({ x: 36, y: 178 + i * 57, w: 560, h: 50 });
  }
  const upgrades = UPGRADES.map((_, i) => ({ x: 946, y: 470 + i * 60, w: 150, h: 40 }));
  const liveries = LIVERIES.map((_, i) => ({ x: 862 + i * 36, y: 698, w: 30, h: 26 }));
  return { cards, upgrades, liveries, fly: { x: 36, y: 640, w: 560, h: 56 } };
}

// Career board above the briefing: rank, promotion progress, banked stars
// and today's patrol order. The whole meta-game in one glanceable panel.
function drawCareerBoard(ctx, game) {
  const total = Object.values(game.missionStars || {})
    .reduce((sum, n) => sum + n, 0);
  const career = careerFor(total);
  panel(ctx, 632, 36, 612, 146, 12);
  label(ctx, "PILOT CAREER", 656, 64, 13, GOLD);
  label(ctx, career.rank.toUpperCase(), 656, 96, 30, "#ffffff");
  label(ctx, `★ ${game.starsBank} banked · ${total}/24 sortie stars`,
    1220, 64, 15, GOLD, "right", "600");
  label(ctx, career.next
    ? `${career.toNext} star${career.toNext === 1 ? "" : "s"} to ${career.next}`
    : "Top of the ladder, legend.",
  1220, 96, 15, DIM, "right", "600");
  ctx.beginPath();
  ctx.roundRect(656, 108, 564, 12, 6);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(656, 108, 564 * career.progress, 12, 6);
  ctx.fillStyle = GOLD;
  ctx.fill();
  if (game.patrol) {
    label(ctx, `TODAY'S PATROL — ${game.patrol.name.toUpperCase()}`,
      656, 146, 15, "#7fe0a8");
    label(ctx, game.patrol.text, 656, 168, 14, INK, "left", "600");
  }
}

export function drawMenu(ctx, game, time) {
  const grad = ctx.createLinearGradient(0, 0, VIEW.width, 0);
  grad.addColorStop(0, "rgba(8,16,30,0.88)");
  grad.addColorStop(0.62, "rgba(8,16,30,0.55)");
  grad.addColorStop(1, "rgba(8,16,30,0.28)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  label(ctx, "SKYWARD SORTIE", 38, 78, 54, "#ffffff");
  label(ctx, "ISLAND AIR PATROL · VESPER CAY", 40, 112, 19, GOLD);
  label(ctx, "Eight sorties. One little aeroplane.",
    40, 142, 16.5, "#d7e6f5", "left", "600");
  drawCareerBoard(ctx, game);

  const layout = menuLayout();
  game.missions.forEach((mission, i) => {
    const card = layout.cards[i];
    const selected = i === game.selectedMission;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 12);
    ctx.fillStyle = selected ? "rgba(24,58,92,0.95)" : "rgba(13,28,46,0.88)";
    ctx.fill();
    ctx.strokeStyle = selected ? GOLD : PANEL_EDGE;
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    label(ctx, mission.name, card.x + 18, card.y + 24, 19, selected ? "#ffffff" : INK);
    label(ctx, mission.goal, card.x + 18, card.y + 44, 13.5, DIM, "left", "600");
    const stars = game.missionStars[mission.id] || 0;
    label(ctx, "★★★".slice(0, stars) + "☆☆☆".slice(0, 3 - stars),
      card.x + card.w - 18, card.y + 26, 19, GOLD, "right");
    label(ctx, `par ${formatClock(mission.parSeconds)} · wind ${mission.windKt} kt`,
      card.x + card.w - 18, card.y + 45, 13, DIM, "right", "600");
  });

  // Selected mission briefing + fly button.
  const mission = game.missions[game.selectedMission];
  panel(ctx, 632, 196, 612, 118, 12);
  label(ctx, "BRIEFING", 656, 222, 13, GOLD);
  wrapText(ctx, mission.brief, 656, 248, 564, 18, INK);
  drawForecastStrip(ctx, game, mission);
  const fly = layout.fly;
  ctx.beginPath();
  ctx.roundRect(fly.x, fly.y, fly.w, fly.h, 12);
  ctx.fillStyle = "#e4572e";
  ctx.fill();
  label(ctx, `▶  FLY: ${mission.name.toUpperCase()}`, fly.x + fly.w / 2, fly.y + 37, 23, "#ffffff", "center");
  drawLogbook(ctx, game);

  // Hangar panel with the aeroplane and upgrades.
  panel(ctx, 632, 330, 612, 432, 12);
  label(ctx, "HANGAR — PATROL PLANE “07”", 656, 362, 15, GOLD);
  drawPlaneProfile(ctx, 938, 414, 0.9, time);
  UPGRADES.forEach((upgrade, i) => {
    const y = 470 + i * 60;
    const level = game.upgrades[upgrade.id] || 0;
    label(ctx, `${upgrade.icon}  ${upgrade.name}`, 656, y + 20, 16.5, INK);
    label(ctx, upgrade.blurb, 656, y + 42, 13, DIM, "left", "600");
    for (let pip = 0; pip < upgrade.max; pip++) {
      ctx.beginPath();
      ctx.roundRect(856 + pip * 26, y + 4, 20, 12, 4);
      ctx.fillStyle = pip < level ? GOLD : "rgba(255,255,255,0.16)";
      ctx.fill();
    }
    const btn = layout.upgrades[i];
    const maxed = level >= upgrade.max;
    const cost = maxed ? null : upgrade.cost[level];
    const afford = !maxed && game.starsBank >= cost;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 9);
    ctx.fillStyle = maxed ? "rgba(255,255,255,0.12)" : afford ? "#2e7d4f" : "rgba(255,255,255,0.16)";
    ctx.fill();
    label(ctx, maxed ? "MAXED" : `UPGRADE ★${cost}`, btn.x + btn.w / 2, btn.y + 26, 15,
      afford || maxed ? "#ffffff" : DIM, "center");
  });
  const paint = LIVERIES[game.livery || 0];
  label(ctx, `PAINT SHOP — ${paint.name.toUpperCase()}`, 656, 717, 13, GOLD);
  layout.liveries.forEach((swatch, i) => {
    ctx.beginPath();
    ctx.roundRect(swatch.x, swatch.y, swatch.w, swatch.h, 7);
    ctx.fillStyle = LIVERIES[i].accent;
    ctx.fill();
    ctx.strokeStyle = i === (game.livery || 0) ? "#ffffff" : PANEL_EDGE;
    ctx.lineWidth = i === (game.livery || 0) ? 3 : 1.5;
    ctx.stroke();
  });
  label(ctx, "Click a sortie, spend stars, then fly. Keys 1–8 pick a mission, Enter takes off.",
    656, 748, 13.5, DIM, "left", "600");
}

// One calm line under the briefing: sky, wind, thermals and your best time,
// with the sortie route dotted along the bottom of the panel. Depth you can
// read at a glance, not another wall of boxes.
function drawForecastStrip(ctx, game, mission) {
  const skies = {
    dawn: "dawn patrol", noon: "midday sun",
    sunset: "golden hour", storm: "storm front",
  };
  const air = mission.phase === "storm" ? "gusting crosswind"
    : mission.windKt >= 9 ? "fresh breeze, light thermals"
      : "light thermals over the bay";
  const best = game.bestTimes && game.bestTimes[mission.id];
  const record = best ? `best ${formatClock(best)} · par ${formatClock(mission.parSeconds)}`
    : `par ${formatClock(mission.parSeconds)} · no time logged yet`;
  label(ctx, `Forecast: ${skies[mission.phase] || mission.phase} · wind ${mission.windKt} kt · ${air}`,
    656, 286, 14, "#bfe0f5", "left", "600");
  label(ctx, record, 1220, 286, 14, GOLD, "right", "600");

  // Route dots: rings or the drop target, spread in flying order.
  const stops = mission.rings
    ? mission.rings.map((ring) => [ring[0], ring[2]])
    : mission.target ? [[mission.target.x, mission.target.z]] : [];
  if (!stops.length) return;
  const rx = (i) => stops.length === 1 ? 700
    : 668 + (i / (stops.length - 1)) * 360;
  ctx.strokeStyle = "rgba(255,211,77,0.55)";
  ctx.lineWidth = 2;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  stops.forEach((stop, i) => {
    void stop;
    if (i === 0) ctx.moveTo(rx(i), 302);
    else ctx.lineTo(rx(i), 302);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  stops.forEach((stop, i) => {
    void stop;
    ctx.beginPath();
    ctx.arc(rx(i), 302, mission.rings ? 5 : 7, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? GOLD : "rgba(200,230,255,0.9)";
    ctx.fill();
  });
  label(ctx, mission.rings ? `route · ${stops.length} gates` : "route · drop zone",
    1052, 307, 12.5, DIM, "left", "600");
}

// Pilot logbook: six medallions earned from stars and hangar work. They sit
// under the fly button as one quiet row, gold when earned, dim until then.
export function logbookMedals(game) {
  const stars = game.missionStars || {};
  const total = Object.values(stars).reduce((sum, n) => sum + n, 0);
  const fitted = Object.values(game.upgrades || {}).reduce((sum, n) => sum + n, 0);
  return [
    ["FF", "FIRST FLIGHT", total >= 1],
    ["RA", "RING ACE", (stars["ring-run"] || 0) >= 3],
    ["SS", "STORM SURVIVOR", (stars["storm-return"] || 0) >= 1],
    ["NO", "NIGHT OWL", (stars["night-mail"] || 0) >= 1],
    ["HC", "HANGAR CHIEF", fitted >= 4],
    ["IL", "ISLAND LEGEND", total >= 18],
  ];
}

function drawLogbook(ctx, game) {
  panel(ctx, 36, 704, 560, 68, 12);
  label(ctx, "PILOT LOGBOOK", 54, 724, 12, GOLD);
  const medals = logbookMedals(game);
  const earned = medals.filter((medal) => medal[2]).length;
  label(ctx, `${earned}/6 earned`, 578, 724, 12, DIM, "right", "600");
  medals.forEach(([initials, name, got], i) => {
    const cx = 82 + i * 92;
    ctx.beginPath();
    ctx.arc(cx, 744, 12, 0, Math.PI * 2);
    ctx.fillStyle = got ? GOLD : "rgba(255,255,255,0.12)";
    ctx.fill();
    label(ctx, initials, cx, 748, 10.5, got ? "#4a3200" : DIM, "center");
    label(ctx, name, cx, 766, 8.5, got ? INK : DIM, "center", "600");
  });
}

function wrapText(ctx, text, x, y, maxWidth, size, color) {
  ctx.font = `600 ${size}px 'Segoe UI', Arial, sans-serif`;
  const words = text.split(" ");
  let line = "";
  let ly = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      label(ctx, line, x, ly, size, color, "left", "600");
      line = word;
      ly += size + 7;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) label(ctx, line, x, ly, size, color, "left", "600");
}

// ---- Debrief ----------------------------------------------------------------

export function resultsLayout() {
  return {
    again: { x: 420, y: 636, w: 200, h: 54 },
    hangar: { x: 660, y: 636, w: 200, h: 54 },
  };
}

export function drawResults(ctx, game, stars) {
  ctx.fillStyle = "rgba(6,12,22,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const { missionState, plane } = game;
  panel(ctx, 340, 130, 600, 560, 16);
  label(ctx, missionState.failed ? "SORTIE LOST" : "SORTIE COMPLETE",
    VIEW.width / 2, 196, 38, missionState.failed ? "#ff8a76" : "#9fe8bb", "center");
  label(ctx, missionState.mission.name, VIEW.width / 2, 232, 19, GOLD, "center");
  if (missionState.failReason) {
    wrapText(ctx, missionState.failReason, 420, 268, 440, 16, "#f0c9c0");
  }
  label(ctx, "★★★".slice(0, stars) + "☆☆☆".slice(0, 3 - stars),
    VIEW.width / 2 - 60, 330, 52, GOLD, "center");
  const grade = missionState.failed ? "—"
    : stars >= 3 && missionState.score >= 950 ? "S"
      : stars >= 3 ? "A" : stars === 2 ? "B" : "C";
  ctx.beginPath();
  ctx.arc(VIEW.width / 2 + 128, 312, 34, 0, Math.PI * 2);
  ctx.fillStyle = grade === "S" ? GOLD : "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, grade, VIEW.width / 2 + 128, 328, 40,
    grade === "S" ? "#4a3200" : INK, "center");
  label(ctx, "GRADE", VIEW.width / 2 + 128, 362, 11, DIM, "center");
  const rows = [
    ["Final score", String(missionState.score)],
    ["Flight time", `${formatClock(missionState.elapsed)}  (par ${formatClock(missionState.mission.parSeconds)})`],
    ["Fuel remaining", `${Math.round(plane.fuel)}%`],
    ["Hull remaining", `${Math.round(100 - plane.damage)}%`],
    ["Touchdown sink", plane._touchdownSink !== undefined
      ? `${plane._touchdownSink.toFixed(1)} m/s at ${Math.round(plane._touchdownSpeed)} kt` : "—"],
    ["Touchdown place", plane._touchdownOnStrip ? "RWY 09 centreline" : "off the strip"],
  ];
  rows.forEach(([name, value], i) => {
    const y = 386 + i * 38;
    label(ctx, name, 420, y, 16.5, DIM, "left", "600");
    label(ctx, value, 860, y, 16.5, INK, "right");
  });
  const layout = resultsLayout();
  for (const [rect, text, fill] of [
    [layout.again, "FLY AGAIN", "#e4572e"],
    [layout.hangar, "HANGAR", "#24507e"],
  ]) {
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 11);
    ctx.fillStyle = fill;
    ctx.fill();
    label(ctx, text, rect.x + rect.w / 2, rect.y + 35, 18, "#ffffff", "center");
  }
}

export function drawPause(ctx) {
  ctx.fillStyle = "rgba(6,12,22,0.66)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 390, 150, 500, 500, 16);
  label(ctx, "PAUSED", VIEW.width / 2, 214, 36, INK, "center");
  CONTROLS_TEXT.forEach(([key, action], i) => {
    const y = 262 + i * 31;
    label(ctx, key, 440, y, 15.5, GOLD, "left", "600");
    label(ctx, action, 840, y, 15.5, INK, "right", "600");
  });
  label(ctx, "Press P to resume · Esc for the hangar", VIEW.width / 2, 622, 15, DIM, "center", "600");
}
