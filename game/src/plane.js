// The aircraft itself: a hand-drawn patrol plane in chase view (wings,
// canopy, tail stripes, prop blur, gear, cargo crate, nav lights) and a lit
// instrument cockpit for the pilot's-eye camera.

import { VIEW, clamp } from "./config.js";

const HULL = "#eef2f4";
const HULL_SHADE = "#c3ced6";
let ACCENT = "#e4572e";
let ACCENT_DARK = "#b23c1c";

// The hangar paint shop: one call recolours stripes, wingtips and tail.
export function setLivery(livery) {
  if (!livery) return;
  ACCENT = livery.accent;
  ACCENT_DARK = livery.dark;
}
const GLASS = "#9fd4e8";

export function drawPlaneChase(ctx, plane, time) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.62 - plane.pitch * 90;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  const bob = Math.sin(time * 7) * clamp(plane.speedKt / 60, 0, 2.2);
  ctx.translate(0, bob);

  drawWing(ctx, plane, -1);
  drawWing(ctx, plane, 1);
  drawStabiliser(ctx);
  drawFuselage(ctx, plane);
  drawFin(ctx);
  if (plane.cargo) drawCargoCrate(ctx);
  if (plane.gearDown) drawLandingGear(ctx);
  drawPropeller(ctx, plane);
  drawNavLights(ctx, time);
  ctx.restore();
}

function drawWing(ctx, plane, side) {
  const flapDrop = plane.flaps * 7;
  ctx.beginPath();
  ctx.moveTo(side * 26, 6);
  ctx.lineTo(side * 196, -16 - Math.abs(plane.roll) * 8);
  ctx.lineTo(side * 208, 2);
  ctx.lineTo(side * 120, 30 + flapDrop);
  ctx.lineTo(side * 34, 34);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -20, 0, 38);
  grad.addColorStop(0, "#f7fafc");
  grad.addColorStop(1, HULL_SHADE);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,90,105,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Orange tip and aileron hinge line.
  ctx.beginPath();
  ctx.moveTo(side * 168, -12);
  ctx.lineTo(side * 196, -16 - Math.abs(plane.roll) * 8);
  ctx.lineTo(side * 208, 2);
  ctx.lineTo(side * 172, 16);
  ctx.closePath();
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(side * 60, 26);
  ctx.lineTo(side * 168, 12);
  ctx.strokeStyle = "rgba(70,90,105,0.4)";
  ctx.stroke();
}

function drawStabiliser(ctx) {
  // Horizontal stabiliser behind the fuselage.
  ctx.beginPath();
  ctx.moveTo(-78, 58);
  ctx.lineTo(-30, 44);
  ctx.lineTo(30, 44);
  ctx.lineTo(78, 58);
  ctx.lineTo(70, 72);
  ctx.lineTo(-70, 72);
  ctx.closePath();
  ctx.fillStyle = HULL_SHADE;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,90,105,0.5)";
  ctx.stroke();
}

function drawFin(ctx) {
  // Vertical fin seen from behind: a slim orange blade rising from the tail
  // cone toward the viewer, patrol number on its flank.
  ctx.beginPath();
  ctx.moveTo(-6, 74);
  ctx.lineTo(-5, 16);
  ctx.quadraticCurveTo(0, 4, 6, 14);
  ctx.lineTo(8, 74);
  ctx.closePath();
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.strokeStyle = ACCENT_DARK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("07", 1, 52);
}

function drawFuselage(ctx, plane) {
  const grad = ctx.createLinearGradient(-34, 0, 34, 0);
  grad.addColorStop(0, HULL_SHADE);
  grad.addColorStop(0.42, "#ffffff");
  grad.addColorStop(1, "#aebbc6");
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(30, -70, 33, -18);
  ctx.quadraticCurveTo(34, 34, 17, 66);
  ctx.quadraticCurveTo(0, 78, -17, 66);
  ctx.quadraticCurveTo(-34, 34, -33, -18);
  ctx.quadraticCurveTo(-30, -70, 0, -96);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,90,105,0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cheatline stripe along the spine.
  ctx.beginPath();
  ctx.moveTo(0, -92);
  ctx.quadraticCurveTo(7, -30, 6, 58);
  ctx.lineTo(-6, 58);
  ctx.quadraticCurveTo(-7, -30, 0, -92);
  ctx.closePath();
  ctx.fillStyle = ACCENT;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Canopy glass with a sky reflection streak.
  ctx.beginPath();
  ctx.ellipse(0, -38, 19, 34, 0, 0, Math.PI * 2);
  const glass = ctx.createLinearGradient(-18, -70, 18, -8);
  glass.addColorStop(0, "#cdeffb");
  glass.addColorStop(0.55, GLASS);
  glass.addColorStop(1, "#4d7d99");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "rgba(40,70,90,0.8)";
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-6, -52, 5, 15, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fill();
  if (plane.damage > 35) {
    ctx.fillStyle = "rgba(60,55,50,0.35)";
    ctx.beginPath();
    ctx.ellipse(14, 18, 13, 20, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCargoCrate(ctx) {
  ctx.fillStyle = "#8a6a42";
  ctx.strokeStyle = "#5f4729";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-21, 52, 42, 30, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-21, 67);
  ctx.lineTo(21, 67);
  ctx.moveTo(0, 52);
  ctx.lineTo(0, 82);
  ctx.stroke();
  ctx.fillStyle = "#fff3d0";
  ctx.font = "bold 10px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("AID", 0, 63);
}

function drawLandingGear(ctx) {
  ctx.strokeStyle = "#54626e";
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, 40);
    ctx.lineTo(side * 38, 76);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 40, 84, 10, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#22282e";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side * 40, 84, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#cfd8de";
    ctx.fill();
  }
}

function drawPropeller(ctx, plane) {
  if (plane.throttle > 0.03 || plane.speedKt > 8) {
    ctx.beginPath();
    ctx.ellipse(0, -98, 62, 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(40,48,56,0.28)";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -98, 46, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(40,48,56,0.35)";
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(0, -98);
    ctx.rotate(plane.propAngle);
    ctx.fillStyle = "#333c44";
    ctx.beginPath();
    ctx.ellipse(0, -34, 6, 36, 0, 0, Math.PI * 2);
    ctx.ellipse(0, 34, 6, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, -98, 9, 0, Math.PI * 2);
  ctx.fillStyle = ACCENT_DARK;
  ctx.fill();
}

function drawNavLights(ctx, time) {
  const blink = Math.sin(time * 6) > 0.55;
  const lights = [
    { x: -206, y: -4, color: "#ff4040" },
    { x: 206, y: -4, color: "#38e06a" },
    { x: 0, y: 74, color: "#ffffff" },
  ];
  for (const light of lights) {
    ctx.beginPath();
    ctx.arc(light.x, light.y, blink ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = light.color;
    ctx.shadowColor = light.color;
    ctx.shadowBlur = blink ? 16 : 4;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// Side profile for the hangar screen: same aeroplane, parked and proud.
export function drawPlaneProfile(ctx, x, y, scale, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(10,24,32,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, 62, 190, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fuselage
  const grad = ctx.createLinearGradient(0, -46, 0, 40);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(1, HULL_SHADE);
  ctx.beginPath();
  ctx.moveTo(-185, 6);
  ctx.quadraticCurveTo(-196, -34, -120, -40);
  ctx.quadraticCurveTo(40, -48, 150, -18);
  ctx.quadraticCurveTo(196, -4, 188, 16);
  ctx.quadraticCurveTo(120, 38, -60, 36);
  ctx.quadraticCurveTo(-160, 34, -185, 6);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(70,90,105,0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.fillRect(-178, 8, 352, 9);
  // Wing and tail
  ctx.beginPath();
  ctx.moveTo(-26, 22);
  ctx.lineTo(44, 22);
  ctx.lineTo(86, 58);
  ctx.lineTo(30, 58);
  ctx.closePath();
  ctx.fillStyle = "#d7e0e7";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(138, -16);
  ctx.lineTo(176, -78);
  ctx.lineTo(196, -74);
  ctx.lineTo(182, -8);
  ctx.closePath();
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 17px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("07", 172, -34);
  // Canopy and windows
  ctx.beginPath();
  ctx.ellipse(-96, -34, 44, 19, -0.08, Math.PI, Math.PI * 2);
  ctx.fillStyle = GLASS;
  ctx.fill();
  ctx.strokeStyle = "rgba(40,70,90,0.8)";
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.roundRect(-34 + i * 34, -28, 20, 15, 5);
    ctx.fillStyle = "#7fb6cc";
    ctx.fill();
  }
  // Propeller, gear, exhaust shimmer
  ctx.save();
  ctx.translate(-196, -6);
  ctx.rotate(1.15 + Math.sin(time * 2) * 0.15);
  ctx.fillStyle = "#333c44";
  ctx.beginPath();
  ctx.ellipse(0, -46, 6, 48, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 46, 6, 48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#54626e";
  ctx.lineWidth = 6;
  for (const gx of [-120, 46]) {
    ctx.beginPath();
    ctx.moveTo(gx, 34);
    ctx.lineTo(gx + 6, 58);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx + 8, 62, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#22282e";
    ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, plane, time) {
  const W = VIEW.width;
  const H = VIEW.height;
  // Nose and prop arc over the glareshield.
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.66, 150, 52, 0, Math.PI, Math.PI * 2);
  ctx.fillStyle = "#dfe7ec";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.6, 210, 26, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(40,48,56,0.22)";
  ctx.fill();
  // Windshield frame pillars.
  ctx.fillStyle = "#20262e";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(84, 0); ctx.lineTo(238, H * 0.62); ctx.lineTo(0, H * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W - 84, 0); ctx.lineTo(W - 238, H * 0.62); ctx.lineTo(W, H * 0.72);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 34);
  // Instrument panel.
  const panelY = H * 0.62;
  const grad = ctx.createLinearGradient(0, panelY, 0, H);
  grad.addColorStop(0, "#39434e");
  grad.addColorStop(1, "#161c22");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(90, H);
  ctx.lineTo(210, panelY);
  ctx.quadraticCurveTo(W / 2, panelY - 42, W - 210, panelY);
  ctx.lineTo(W - 90, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(160,190,215,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  drawAttitudeGauge(ctx, W / 2, panelY + 88, 62, plane);
  drawDialGauge(ctx, W / 2 - 186, panelY + 84, 50, "AIRSPEED kt",
    plane.speedKt / 220, Math.round(plane.speedKt));
  drawDialGauge(ctx, W / 2 + 186, panelY + 84, 50, "ALTITUDE m",
    clamp(plane.y / 1200, 0, 1), Math.round(plane.y));
  drawDialGauge(ctx, W / 2 - 316, panelY + 96, 40, "FUEL %",
    plane.fuel / 100, Math.round(plane.fuel));
  drawDialGauge(ctx, W / 2 + 316, panelY + 96, 40, "THROTTLE %",
    plane.throttle, Math.round(plane.throttle * 100));
  drawWarningLamps(ctx, plane, time, panelY);
  // Yoke.
  ctx.save();
  ctx.translate(W / 2, H - 30);
  ctx.rotate(plane.roll * 0.7);
  ctx.strokeStyle = "#10151a";
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(0, 22, 58, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.lineTo(0, -8);
  ctx.stroke();
  ctx.restore();
}

function drawAttitudeGauge(ctx, x, y, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch * 130, -r, r);
  ctx.fillStyle = "#4d8fc2";
  ctx.fillRect(-r - 20, -r - 20, (r + 20) * 2, r + 20 + pitchPx);
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(-r - 20, pitchPx, (r + 20) * 2, r + 20);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  for (const off of [-36, -18, 18, 36]) {
    ctx.beginPath();
    ctx.moveTo(-22, pitchPx + off);
    ctx.lineTo(22, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#0d1116";
  ctx.lineWidth = 7;
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 44, y); ctx.lineTo(x - 14, y); ctx.lineTo(x - 14, y + 10);
  ctx.moveTo(x + 44, y); ctx.lineTo(x + 14, y); ctx.lineTo(x + 14, y + 10);
  ctx.stroke();
  ctx.fillStyle = "#ffd34d";
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  gaugeLabel(ctx, x, y + r + 20, "ATTITUDE");
}

function drawDialGauge(ctx, x, y, r, label, fraction, value) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#11161c";
  ctx.fill();
  ctx.strokeStyle = "#05080b";
  ctx.lineWidth = 6;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
    ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
    ctx.strokeStyle = i > 8 ? "#ff6a55" : "#cfe0ee";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needle) * (r - 14), y + Math.sin(needle) * (r - 14));
  ctx.strokeStyle = "#ffd34d";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#e8eef4";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(String(value), x, y + r * 0.55);
  gaugeLabel(ctx, x, y + r + 19, label);
}

function gaugeLabel(ctx, x, y, text) {
  ctx.fillStyle = "#a9bfd2";
  ctx.font = "bold 11px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, x, y);
}

function drawWarningLamps(ctx, plane, time, panelY) {
  const lamps = [
    { label: "STALL", on: plane.stalled, color: "#ff5040" },
    { label: "GEAR", on: plane.gearDown, color: "#58e08a" },
    { label: "FLAP", on: plane.flaps > 0, color: "#ffd34d" },
    { label: "FUEL", on: plane.fuel < 22, color: "#ff5040" },
    { label: "CARGO", on: plane.cargo, color: "#6ac8ff" },
  ];
  lamps.forEach((lamp, i) => {
    const x = VIEW.width / 2 - 176 + i * 88;
    const y = panelY + 176;
    const lit = lamp.on && (lamp.label !== "STALL" || Math.sin(time * 9) > -0.2);
    ctx.beginPath();
    ctx.roundRect(x - 38, y - 15, 76, 30, 6);
    ctx.fillStyle = lit ? lamp.color : "#232b33";
    ctx.shadowColor = lit ? lamp.color : "transparent";
    ctx.shadowBlur = lit ? 14 : 0;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lit ? "#141a20" : "#5d6b78";
    ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(lamp.label, x, y + 5);
  });
}
