// Skyward Sortie — Island Air Patrol. Game state machine (hangar, flying,
// paused, debrief), the frame loop, cargo crate, particles, weather effects
// and deterministic screenshot scenes (?shot=cover|cockpit|cargo|hangar).

import {
  VIEW, SKY_PHASES, UPGRADES, LIVERIES, PATROLS, patrolForToday, clamp, rad, seededRandom,
} from "./config.js";
import { buildVillage, buildTrees, buildClouds, buildBoats, heightAt } from "./terrain.js";
import { createPlane, stepPlane, windForMission, forwardVector } from "./physics.js";
import {
  MISSIONS, createMissionState, updateMission, currentObjective,
  distanceToObjective, starsForScore,
} from "./missions.js";
import {
  makeCamera, project, drawSky, drawOcean, drawTerrain, drawRunway,
  drawSkyRings, drawDropTarget, drawLandmarks, drawTrees, drawClouds,
  drawBoats, drawParticles, drawPlaneShadow, drawObjectiveMarker,
} from "./render.js";
import { drawPlaneChase, drawPlaneProfile, drawCockpit, setLivery } from "./plane.js";
import { drawHud, drawMenu, drawResults, drawPause, menuLayout, resultsLayout } from "./hud.js";
import { FlightAudio } from "./audio.js";
import { Input, canvasPoint, inside } from "./input.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const audio = new FlightAudio();

const game = {
  screen: "menu",
  missions: MISSIONS,
  selectedMission: 0,
  missionState: createMissionState(MISSIONS[0]),
  plane: createPlane(MISSIONS[0].spawn),
  cameraMode: "chase",
  upgrades: { engine: 0, tank: 0, armor: 0 },
  starsBank: 4,
  missionStars: {},
  bestTimes: {},
  photoMode: false,
  livery: 0,
  patrol: patrolForToday(),
  radio: [],
  thermalLift: 0,
  houses: buildVillage(),
  trees: buildTrees(),
  clouds: buildClouds(),
  boats: buildBoats(),
  particles: [],
  crate: null,
  banner: null,
  wind: { x: 0, z: 0, kt: 0 },
  objective: null,
  time: 0,
  paused: false,
  shotMode: null,
  resultStars: 0,
  stallBeepAt: 0,
};

loadProgress();
const input = new Input(canvas, handleAction);
canvas.addEventListener("click", handleClick);
setupShotMode(new URLSearchParams(location.search).get("shot"));

function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem("skyward-sortie") || "null");
    if (!saved) return;
    game.starsBank = saved.starsBank ?? game.starsBank;
    game.missionStars = saved.missionStars || {};
    game.bestTimes = saved.bestTimes || {};
    game.upgrades = { ...game.upgrades, ...(saved.upgrades || {}) };
    game.livery = clamp(saved.livery || 0, 0, LIVERIES.length - 1);
    setLivery(LIVERIES[game.livery]);
  } catch { /* private mode: progress simply does not persist */ }
}

function saveProgress() {
  try {
    localStorage.setItem("skyward-sortie", JSON.stringify({
      starsBank: game.starsBank,
      missionStars: game.missionStars,
      bestTimes: game.bestTimes,
      upgrades: game.upgrades,
      livery: game.livery,
    }));
  } catch { /* see loadProgress */ }
}

function radioCall(text) {
  game.radio.push(text);
  if (game.radio.length > 6) game.radio.shift();
}

function startMission(index) {
  game.selectedMission = index;
  const mission = MISSIONS[index];
  game.missionState = createMissionState(mission);
  game.missionState.patrol = game.patrol;
  game.radio = [
    `Tower: Patrol 07, ${mission.name.split("· ")[1] || mission.name}, cleared.`,
    `Tower: Today's order, ${game.patrol.name}. Good hunting.`,
  ];
  game.plane = createPlane(mission.spawn);
  game.cameraMode = "chase";
  game.crate = null;
  game.particles = [];
  game.paused = false;
  game.screen = "flying";
  showBanner(`${mission.name} — good hunting`, 3.2);
  audio.start();
}

function showBanner(text, seconds = 2.6) {
  game.banner = { text, until: game.time + seconds };
}

function handleAction(action) {
  audio.start();
  if (action.startsWith("mission-") && game.screen === "menu") {
    game.selectedMission = Number(action.slice(8));
    return;
  }
  if (action === "confirm") {
    if (game.screen === "menu") startMission(game.selectedMission);
    else if (game.screen === "results") startMission(game.selectedMission);
    return;
  }
  if (action === "back") {
    if (game.screen === "flying" || game.screen === "results") game.screen = "menu";
    game.paused = false;
    return;
  }
  if (action === "mute") {
    showBanner(audio.toggleMute() ? "SOUND OFF" : "SOUND ON", 1.4);
    return;
  }
  if (action === "photo") {
    game.photoMode = !game.photoMode;
    if (!game.photoMode) showBanner("FULL INSTRUMENTS", 1.2);
    return;
  }
  if (game.screen !== "flying") return;
  const plane = game.plane;
  if (action === "gear" && plane.airborne) {
    plane.gearDown = !plane.gearDown;
    showBanner(plane.gearDown ? "GEAR DOWN" : "GEAR UP", 1.4);
  } else if (action === "flaps") {
    plane.flaps = (plane.flaps + 1) % 3;
    showBanner(["FLAPS UP", "FLAPS 1 — MORE LIFT, MORE DRAG", "FLAPS 2 — LANDING"][plane.flaps], 1.6);
  } else if (action === "camera") {
    const modes = ["chase", "cockpit", "tower"];
    game.cameraMode = modes[(modes.indexOf(game.cameraMode) + 1) % modes.length];
    showBanner(`CAMERA: ${game.cameraMode.toUpperCase()}`, 1.2);
  } else if (action === "pause") {
    game.paused = !game.paused;
  } else if (action === "drop") {
    dropCargo();
  }
}

function handleClick(event) {
  audio.start();
  const point = canvasPoint(canvas, event);
  if (game.screen === "menu") {
    const layout = menuLayout();
    layout.cards.forEach((card, i) => {
      if (inside(point, card)) game.selectedMission = i;
    });
    layout.upgrades.forEach((btn, i) => {
      if (inside(point, btn)) buyUpgrade(UPGRADES[i]);
    });
    layout.liveries.forEach((swatch, i) => {
      if (!inside(point, swatch)) return;
      game.livery = i;
      setLivery(LIVERIES[i]);
      saveProgress();
      audio.chime();
    });
    if (inside(point, layout.fly)) startMission(game.selectedMission);
  } else if (game.screen === "results") {
    const layout = resultsLayout();
    if (inside(point, layout.again)) startMission(game.selectedMission);
    if (inside(point, layout.hangar)) game.screen = "menu";
  }
}

function buyUpgrade(upgrade) {
  const level = game.upgrades[upgrade.id] || 0;
  if (level >= upgrade.max) return;
  const cost = upgrade.cost[level];
  if (game.starsBank < cost) {
    showBanner(`NEED ★${cost} — FLY MORE SORTIES`, 2);
    return;
  }
  game.starsBank -= cost;
  game.upgrades[upgrade.id] = level + 1;
  saveProgress();
  audio.chime();
}

function dropCargo() {
  const plane = game.plane;
  if (!plane.cargo || !plane.airborne) return;
  const fwd = forwardVector(plane);
  const speedMs = plane.speedKt * 0.5144;
  game.crate = {
    x: plane.x, y: plane.y - 6, z: plane.z,
    vx: fwd.x * speedMs * 0.82, vy: -2, vz: fwd.z * speedMs * 0.82,
    age: 0, landed: false,
  };
  plane.cargo = false;
  radioCall("Patrol 07: Cargo away, chute deploying.");
  audio.drop();
  showBanner("CARGO AWAY!", 2.4);
}

function updateCrate(dt) {
  const crate = game.crate;
  if (!crate || crate.landed) return;
  crate.age += dt;
  const chuteOpen = crate.age > 0.9;
  const targetFall = chuteOpen ? -13 : -42;
  crate.vy += (targetFall - crate.vy) * Math.min(1, dt * (chuteOpen ? 1.6 : 0.5));
  crate.vx += (game.wind.x * 1.6 - crate.vx) * dt * (chuteOpen ? 0.5 : 0.05);
  crate.vz += (game.wind.z * 1.6 - crate.vz) * dt * (chuteOpen ? 0.5 : 0.05);
  crate.x += crate.vx * dt;
  crate.y += crate.vy * dt;
  crate.z += crate.vz * dt;
  const groundY = Math.max(0, heightAt(crate.x, crate.z)) + 3;
  if (crate.y <= groundY) {
    crate.y = groundY;
    crate.landed = true;
    settleCargoScore(crate);
  }
}

function settleCargoScore(crate) {
  const state = game.missionState;
  const target = state.mission.target;
  if (!target) return;
  const dist = Math.hypot(crate.x - target.x, crate.z - target.z);
  state.cargoDropped = true;
  state.cargoScore = Math.max(0, Math.round(560 - dist * 2.2));
  state.score += state.cargoScore;
  state.checklist[0].done = true;
  state.checklist[1].done = dist <= 120;
  state.checklist[1].label = dist <= 120
    ? `Crate down ${Math.round(dist)} m from centre`
    : `Crate missed by ${Math.round(dist)} m`;
  showBanner(dist <= 40 ? `BULLSEYE DROP +${state.cargoScore}`
    : dist <= 120 ? `CARGO IN THE RINGS +${state.cargoScore}`
      : `CARGO DOWN ${Math.round(dist)} m OUT +${state.cargoScore}`, 3.4);
  audio.chime();
  burst(crate.x, crate.y + 4, crate.z, "255,214,150", 26, 13);
}

function burst(x, y, z, color, count, size) {
  const rand = seededRandom(Math.floor(game.time * 997) + count);
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y, z,
      vx: (rand() - 0.5) * 26, vy: rand() * 17, vz: (rand() - 0.5) * 26,
      size: size * (0.5 + rand()), color, alpha: 0.75, life: 1, decay: 0.7 + rand() * 0.7,
    });
  }
}

function spawnTrail(dt) {
  const plane = game.plane;
  if (!plane.airborne || plane.throttle < 0.25) return;
  const fwd = forwardVector(plane);
  const right = { x: Math.cos(plane.heading), z: Math.sin(plane.heading) };
  const wingtipTrail = plane.gForce > 1.45 || plane.speedKt > 158;
  for (const side of wingtipTrail ? [-1, 1] : [0]) {
    game.particles.push({
      x: plane.x - fwd.x * 16 + right.x * side * 30,
      y: plane.y - 1,
      z: plane.z - fwd.z * 16 + right.z * side * 30,
      vx: -fwd.x * 7, vy: -1.2, vz: -fwd.z * 7,
      size: wingtipTrail ? 4.5 : 3,
      color: plane.damage > 55 ? "70,64,60" : "255,255,255",
      alpha: wingtipTrail ? 0.5 : 0.3,
      life: 1, decay: 0.55,
    });
  }
  void dt;
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.life -= p.decay * dt;
    p.size += dt * 5;
  }
  game.particles = game.particles.filter((p) => p.life > 0).slice(-420);
}

function reactToEvents(events) {
  const state = game.missionState;
  for (const event of events) {
    if (event === "ring") {
      audio.ring();
      radioCall(`Tower: Ring ${state.ringsDone} clean. Keep her tidy, 07.`);
      showBanner(`RING ${state.ringsDone}/${state.mission.rings.length} +150`, 1.8);
      burst(game.plane.x, game.plane.y, game.plane.z, "255,211,77", 22, 7);
    } else if (event === "rings-complete") {
      audio.fanfare();
      showBanner("ALL RINGS — BRING HER HOME TO RWY 09", 3.2);
    } else if (event === "takeoff") {
      showBanner("AIRBORNE — GEAR UP WITH G", 2.2);
      radioCall("Tower: Airborne. Wind is kind today, 07.");
    } else if (event === "smooth") {
      audio.thud(false);
      showBanner("SMOOTH TOUCHDOWN +250 — ROLL OUT SLOW", 3);
    } else if (event === "hard-landing") {
      audio.thud(true);
      showBanner("HARD ARRIVAL — THE FRAME NOTICED", 2.8);
      burst(game.plane.x, game.plane.y, game.plane.z, "200,190,170", 30, 11);
    } else if (event === "boat-found") {
      audio.chime();
      showBanner("ORANGE SMOKE SIGHTED — CIRCLE LOW OVER HER", 3.2);
    } else if (event === "rescue-marked") {
      audio.fanfare();
      showBanner("POSITION MARKED — RESCUE LAUNCH AWAY", 3.2);
    } else if (event === "mission-complete") {
      finishMission();
    } else if (event === "failed") {
      finishMission();
    } else if (event === "stall") {
      audio.stallWarning();
    }
  }
}

function finishMission() {
  const state = game.missionState;
  game.resultStars = starsForScore(state);
  const previous = game.missionStars[state.mission.id] || 0;
  if (game.resultStars > previous) {
    game.starsBank += game.resultStars - previous;
    game.missionStars[state.mission.id] = game.resultStars;
  }
  if (!state.failed) {
    const logged = game.bestTimes[state.mission.id];
    if (!logged || state.elapsed < logged) {
      game.bestTimes[state.mission.id] = Math.round(state.elapsed);
    }
  }
  saveProgress();
  game.screen = "results";
  if (!state.failed) audio.fanfare();
}

function update(dt) {
  if (game.screen !== "flying" || game.paused) return;
  const axes = input.axes();
  game.plane._braking = axes.braking && !game.plane.airborne;
  game.wind = windForMission(game.missionState.mission, game.time);
  const physicsEvents = stepPlane(game.plane, axes, dt, game.upgrades, game.wind);
  applyThermals(dt);
  const missionEvents = updateMission(game.missionState, game.plane, dt, physicsEvents);
  reactToEvents([...physicsEvents, ...missionEvents]);
  if (game.plane.stalled && game.time > game.stallBeepAt) {
    audio.stallWarning();
    game.stallBeepAt = game.time + 0.85;
  }
  updateCrate(dt);
  spawnTrail(dt);
  updateParticles(dt);
  audio.update(game.plane, true);
}

// Sun-warmed slopes breathe upward. Over land below 650 m, outside the
// storm, a gentle thermal adds climb you can ride to save fuel; the rising
// motes around the wing are the tell. It never lifts a stalled wing.
function applyThermals(dt) {
  const plane = game.plane;
  const phase = game.missionState.mission.phase;
  const overLand = heightAt(plane.x, plane.z) > 24;
  const active = plane.airborne && !plane.stalled && overLand
    && plane.y < 650 && phase !== "storm";
  const target = active ? 2.4 : 0;
  game.thermalLift += (target - game.thermalLift) * Math.min(1, dt * 1.4);
  if (game.thermalLift < 0.15) return;
  plane.y += game.thermalLift * dt;
  plane.verticalMs += game.thermalLift * dt * 0.6;
  if (Math.random() < dt * 9) {
    game.particles.push({
      x: plane.x + (Math.random() - 0.5) * 90,
      y: plane.y - 26,
      z: plane.z + (Math.random() - 0.5) * 90,
      vx: 0, vy: 11, vz: 0,
      size: 3.2, color: "255,236,180", alpha: 0.55, life: 1, decay: 0.8,
    });
  }
}

function drawCrate(cam) {
  const crate = game.crate;
  if (!crate) return;
  const p = project(cam, crate.x, crate.y, crate.z);
  if (!p) return;
  const s = clamp(p.scale * 15, 5, 64);
  if (!crate.landed && crate.age > 0.9) {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 1.5, s * 1.35, s * 0.52, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = "#e4572e";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - s * 1.25, p.y - s * 1.45);
    ctx.lineTo(p.x, p.y - s * 0.4);
    ctx.moveTo(p.x + s * 1.25, p.y - s * 1.45);
    ctx.lineTo(p.x, p.y - s * 0.4);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a6a42";
  ctx.strokeStyle = "#5f4729";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(p.x - s / 2, p.y - s / 2, s, s * 0.82, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff3d0";
  ctx.font = `bold ${Math.max(9, s * 0.3)}px 'Segoe UI', Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("AID", p.x, p.y + s * 0.12);
}

function drawRain(time) {
  ctx.strokeStyle = "rgba(200,220,240,0.4)";
  ctx.lineWidth = 1.6;
  const rand = seededRandom(3313);
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = (rand() * VIEW.width + time * 260) % VIEW.width;
    const y = (rand() * VIEW.height + time * 620) % VIEW.height;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}

function render() {
  const mission = game.missionState.mission;
  const sky = SKY_PHASES[game.screen === "menu" ? "sunset" : mission.phase];
  const camMode = game.screen === "menu" ? "menu" : game.cameraMode;
  const cam = makeCamera(game.plane, camMode, game.time);
  game.objective = game.screen === "flying"
    ? currentObjective(game.missionState, game.plane) : null;

  drawSky(ctx, sky, cam, game.time);
  drawOcean(ctx, cam, sky, game.time);
  drawTerrain(ctx, cam, sky, game.screen === "menu" ? { x: 0, z: 500 } : game.plane);
  drawRunway(ctx, cam, game.time);
  if (mission.kind === "cargo" && game.screen !== "menu") {
    drawDropTarget(ctx, cam, mission.target, game.time);
  }
  drawLandmarks(ctx, cam, game.houses, game.time);
  drawTrees(ctx, cam, game.trees);
  drawBoats(ctx, cam, game.boats,
    mission.kind === "rescue" && game.screen !== "menu" ? mission.target : null, game.time);
  if (game.screen !== "menu") drawSkyRings(ctx, cam, game.missionState, game.time);
  drawParticles(ctx, cam, game.particles);
  if (game.screen !== "menu") {
    drawPlaneShadow(ctx, cam, game.plane);
    drawCrate(cam);
  }
  drawClouds(ctx, cam, game.clouds, game.time, mission.phase === "storm");

  if (game.screen === "menu") {
    drawMenu(ctx, game, game.time);
    return;
  }
  if (game.cameraMode === "chase") {
    drawPlaneChase(ctx, game.plane, game.time);
  } else if (game.cameraMode === "tower") {
    const p = project(cam, game.plane.x, game.plane.y, game.plane.z);
    if (p) drawPlaneProfile(ctx, p.x, p.y, clamp(p.scale * 1.5, 0.18, 1.1), game.time);
  }
  if (mission.phase === "storm") drawRain(game.time);
  if (game.cameraMode === "cockpit") drawCockpit(ctx, game.plane, game.time);
  if (game.objective) {
    drawObjectiveMarker(ctx, cam, game.objective,
      distanceToObjective(game.missionState, game.plane), game.time);
  }
  drawHud(ctx, game, game.time);
  if (game.screen === "results") drawResults(ctx, game, game.resultStars);
  if (game.paused) drawPause(ctx);
}

// Deterministic scenes for the entry screenshots: real renders of the game
// code with a posed aircraft, exactly what a player sees a second later.
function setupShotMode(shot) {
  if (!shot) return;
  game.shotMode = shot;
  game.time = 12;
  game.patrol = PATROLS[0];
  if (shot === "hangar") {
    game.screen = "menu";
    game.selectedMission = 0;
    game.starsBank = 9;
    game.missionStars = {
      "ring-run": 3, "cargo-drop": 2, "canyon-slalom": 3,
      "rescue-beacon": 2, "lighthouse-dash": 2,
    };
    game.bestTimes = { "ring-run": 161, "cargo-drop": 204, "canyon-slalom": 178 };
    game.upgrades = { engine: 1, tank: 1, armor: 1, wing: 1 };
    game.livery = 1;
    setLivery(LIVERIES[1]);
    return;
  }
  game.screen = "flying";
  if (shot === "cover") {
    game.missionState = createMissionState(MISSIONS[0]);
    game.missionState.ringIndex = 2;
    game.missionState.ringsDone = 2;
    game.missionState.score = 300;
    game.missionState.elapsed = 74;
    game.missionState.checklist[0].label = "Sky rings 2/8";
    game.plane = createPlane({
      airborne: true, x: -262, y: 382, z: 802, heading: rad(49), pitch: rad(4),
      roll: rad(-19), speedKt: 152, throttle: 0.74, fuel: 68, damage: 6, gearDown: false,
    });
    game.plane.verticalMs = 3.4;
    game.plane.gForce = 1.15;
    game.photoMode = false;
    game.missionState.patrol = game.patrol;
    game.radio = [
      "Tower: Patrol 07, Ring Run cleared.",
      "Tower: Ring 2 clean. Keep her tidy, 07.",
      "Patrol 07: Ring 3 in sight, banking in.",
    ];
    game.banner = null;
  } else if (shot === "cockpit") {
    game.selectedMission = 5;
    game.missionState = createMissionState(MISSIONS[5]);
    game.missionState.elapsed = 96;
    game.missionState.score = 180;
    game.missionState.checklist[0].done = true;
    game.plane = createPlane({
      airborne: true, x: -1210, y: 98, z: 1450, heading: rad(90), pitch: rad(-3),
      speedKt: 84, throttle: 0.38, fuel: 54, gearDown: true, flaps: 2,
    });
    game.plane.verticalMs = -2.6;
    game.cameraMode = "cockpit";
    game.radio = [
      "Tower: 07, final RWY 09, wind 8 kt.",
      "Patrol 07: Gear down, flaps full, on speed.",
    ];
  } else if (shot === "cargo") {
    game.selectedMission = 1;
    game.missionState = createMissionState(MISSIONS[1]);
    game.missionState.elapsed = 88;
    game.missionState.score = 120;
    game.missionState.checklist[0].done = true;
    game.plane = createPlane({
      airborne: true, x: 430, y: 332, z: 1405, heading: rad(96), pitch: rad(2),
      roll: rad(9), speedKt: 104, throttle: 0.58, fuel: 61, gearDown: false,
    });
    game.plane.verticalMs = 1.8;
    game.crate = {
      x: 965, y: 188, z: 1635, vx: 18, vy: -13, vz: 2, age: 2.4, landed: false,
    };
    game.banner = { text: "CARGO AWAY!", until: 99 };
    game.radio = [
      "Tower: Coral Beach is clear below you, 07.",
      "Patrol 07: Cargo away, chute deploying.",
    ];
  }
  game.wind = windForMission(game.missionState.mission, game.time);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (!game.shotMode) {
    game.time += dt;
    update(dt);
  }
  render();
  if (game.shotMode) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
