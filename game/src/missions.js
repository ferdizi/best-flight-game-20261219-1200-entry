// Eight sorties over Vesper Cay. Each mission is a list of objectives the HUD
// ticks off live: ring gates, cargo drops, a rescue search, a storm return,
// a precision landing, a dawn coast race and the evening mail run. Stars
// earned buy hangar upgrades between flights.

import { rad } from "./config.js";

export const MISSIONS = [
  {
    id: "ring-run", name: "1 · Ring Run", kind: "rings", phase: "sunset",
    brief: "Thread all 8 sky rings over the bay, then land back on RWY 09.",
    goal: "8 rings + landing", parSeconds: 210, windKt: 4, gustKt: 1, windDir: 0.8,
    spawn: { airborne: true, x: -1500, y: 330, z: 1250, heading: rad(72), speedKt: 132, throttle: 0.72, gearDown: false },
    rings: [
      [-1050, 340, 1050], [-520, 380, 760], [60, 430, 520], [640, 400, 640],
      [1180, 350, 980], [1520, 310, 1420], [980, 280, 1780], [240, 250, 1900],
    ],
  },
  {
    id: "cargo-drop", name: "2 · Cargo Drop", kind: "cargo", phase: "noon",
    brief: "Carry the crate to Coral Beach. Press Space low and slow over the target rings.",
    goal: "drop in the rings", parSeconds: 240, windKt: 6, gustKt: 2, windDir: 2.2,
    spawn: { airborne: true, x: -1400, y: 300, z: 1450, heading: rad(88), speedKt: 118, throttle: 0.66, gearDown: false, cargo: true },
    target: { x: 1320, z: 1560, name: "Coral Beach" },
  },
  {
    id: "canyon-slalom", name: "3 · Canyon Slalom", kind: "rings", phase: "dawn",
    brief: "Low gates between the peaks. Throttle discipline: slow is smooth, stalled is not.",
    goal: "7 low gates", parSeconds: 200, windKt: 5, gustKt: 2, windDir: -0.6,
    spawn: { airborne: true, x: -1900, y: 420, z: -250, heading: rad(80), speedKt: 124, throttle: 0.7, gearDown: false },
    rings: [
      [-1350, 330, -420], [-820, 300, -620], [-260, 340, -430], [320, 320, -700],
      [880, 300, -520], [1400, 340, -180], [1720, 300, 420],
    ],
  },
  {
    id: "rescue-beacon", name: "4 · Rescue Beacon", kind: "rescue", phase: "noon",
    brief: "A fishing boat is taking on water. Find the orange smoke, circle it low, then come home.",
    goal: "find + circle boat", parSeconds: 300, windKt: 7, gustKt: 3, windDir: 1.4,
    spawn: { airborne: true, x: -900, y: 380, z: 1500, heading: rad(55), speedKt: 126, throttle: 0.7, gearDown: false },
    target: { x: 2050, z: 1650, name: "MV Petrel" },
  },
  {
    id: "storm-return", name: "5 · Storm Return", kind: "storm", phase: "storm",
    brief: "Weather closed in over the peaks. Ride the gusts home and put her down in one piece.",
    goal: "land in the storm", parSeconds: 260, windKt: 17, gustKt: 9, windDir: 2.8,
    spawn: { airborne: true, x: 900, y: 640, z: -1400, heading: rad(205), speedKt: 138, throttle: 0.78, gearDown: false, fuel: 46 },
  },
  {
    id: "final-landing", name: "6 · Captain's Landing", kind: "landing", phase: "sunset",
    brief: "One approach, judged like a checkride: gear, flaps, on speed, on the centreline, gentle.",
    goal: "precision landing", parSeconds: 180, windKt: 8, gustKt: 2, windDir: 1.1,
    spawn: { airborne: true, x: -2350, y: 260, z: 1450, heading: rad(90), speedKt: 96, throttle: 0.42, gearDown: true, flaps: 1 },
  },
  {
    id: "lighthouse-dash", name: "7 · Lighthouse Dash", kind: "rings", phase: "dawn",
    brief: "Race the sunrise around the coast: nine gates hugging the cliffs, then home before the light turns.",
    goal: "9 coast gates", parSeconds: 190, windKt: 9, gustKt: 3, windDir: 1.9,
    spawn: { airborne: true, x: -2100, y: 300, z: 900, heading: rad(78), speedKt: 142, throttle: 0.8, gearDown: false },
    rings: [
      [-1600, 290, 620], [-1050, 260, 380], [-480, 310, 240], [120, 280, 330],
      [700, 330, 560], [1250, 300, 860], [1680, 340, 1240], [1500, 290, 1720],
      [820, 260, 1980],
    ],
  },
  {
    id: "night-mail", name: "8 · Night Mail", kind: "cargo", phase: "sunset",
    brief: "The evening post must reach the lighthouse keeper. One crate, fading light, no second pass.",
    goal: "drop at the lighthouse", parSeconds: 230, windKt: 11, gustKt: 4, windDir: 3.4,
    spawn: { airborne: true, x: -1750, y: 420, z: 1150, heading: rad(84), speedKt: 122, throttle: 0.68, gearDown: false, cargo: true },
    target: { x: 1760, z: 620, name: "Lighthouse Point" },
  },
];

export function createMissionState(mission) {
  return {
    mission,
    startedAt: 0,
    elapsed: 0,
    ringIndex: 0,
    ringsDone: 0,
    cargoDropped: false,
    cargoScore: 0,
    circledSeconds: 0,
    foundBoat: false,
    landed: false,
    finished: false,
    failed: false,
    failReason: "",
    score: 0,
    patrol: null,
    messages: [],
    checklist: buildChecklist(mission),
  };
}

function buildChecklist(mission) {
  if (mission.kind === "rings") {
    return [
      { label: `Sky rings 0/${mission.rings.length}`, done: false },
      { label: "Land on RWY 09", done: false },
      { label: "Hull damage under 25%", done: false },
    ];
  }
  if (mission.kind === "cargo") {
    return [
      { label: "Reach Coral Beach target", done: false },
      { label: "Drop crate inside the rings", done: false },
      { label: "Land on RWY 09", done: false },
    ];
  }
  if (mission.kind === "rescue") {
    return [
      { label: "Find the orange smoke", done: false },
      { label: "Circle low for 8 seconds", done: false },
      { label: "Land on RWY 09", done: false },
    ];
  }
  return [
    { label: "Gear down, flaps set", done: false },
    { label: "Touch down on RWY 09", done: false },
    { label: "Roll out under 20 kt", done: false },
  ];
}

export function currentObjective(state, plane) {
  const m = state.mission;
  if (state.finished) return null;
  if (m.kind === "rings" && state.ringIndex < m.rings.length) {
    const [x, y, z] = m.rings[state.ringIndex];
    return { x, y, z, label: `RING ${state.ringIndex + 1}/${m.rings.length}` };
  }
  if (m.kind === "cargo" && !state.cargoDropped) {
    return { x: m.target.x, y: 30, z: m.target.z, label: "DROP ZONE" };
  }
  if (m.kind === "rescue" && state.circledSeconds < 8) {
    return { x: m.target.x, y: 40, z: m.target.z, label: state.foundBoat ? "CIRCLE LOW" : "SEARCH" };
  }
  return { x: -350, y: 40, z: 1450, label: "RWY 09" };
}

export function distanceToObjective(state, plane) {
  const o = currentObjective(state, plane);
  if (!o) return 0;
  return Math.hypot(plane.x - o.x, plane.y - o.y, plane.z - o.z);
}

// Called every frame; returns short event strings for sound and banners.
export function updateMission(state, plane, dt, events) {
  const out = [];
  if (state.finished) return out;
  state.elapsed += dt;
  const m = state.mission;

  if (m.kind === "rings" && state.ringIndex < m.rings.length) {
    const [x, y, z] = m.rings[state.ringIndex];
    if (Math.hypot(plane.x - x, plane.y - y, plane.z - z) < 78) {
      state.ringIndex += 1;
      state.ringsDone += 1;
      state.score += 150 + (state.patrol ? state.patrol.ringBonus : 0);
      state.checklist[0].label = `Sky rings ${state.ringsDone}/${m.rings.length}`;
      state.checklist[0].done = state.ringIndex >= m.rings.length;
      out.push(state.ringIndex >= m.rings.length ? "rings-complete" : "ring");
    }
  }

  if (m.kind === "rescue") {
    const d = Math.hypot(plane.x - m.target.x, plane.z - m.target.z);
    if (d < 900 && !state.foundBoat) {
      state.foundBoat = true;
      state.checklist[0].done = true;
      out.push("boat-found");
    }
    if (state.foundBoat && d < 520 && plane.y < 240) {
      state.circledSeconds += dt;
      state.checklist[1].label = `Circle low ${Math.min(8, state.circledSeconds).toFixed(0)}/8s`;
      if (state.circledSeconds >= 8 && !state.checklist[1].done) {
        state.checklist[1].done = true;
        state.score += 300;
        out.push("rescue-marked");
      }
    }
  }

  if (plane.gearDown && plane.flaps > 0) {
    const gearItem = state.checklist.find((c) => c.label.startsWith("Gear"));
    if (gearItem) gearItem.done = true;
  }

  for (const event of events) {
    if (event === "smooth-landing" || event === "field-landing" || event === "hard-landing") {
      state.landed = true;
      const stripItem = state.checklist.find((c) => c.label.includes("RWY 09") || c.label.includes("Touch down"));
      if (stripItem && plane._touchdownOnStrip) stripItem.done = true;
      if (event === "smooth-landing") { state.score += 250; out.push("smooth"); }
    }
    if (event === "wrecked") {
      state.failed = true;
      state.finished = true;
      state.failReason = "The airframe gave up. The island keeps this one.";
      out.push("failed");
    }
  }

  if (plane.fuel <= 0 && !plane.airborne && plane.speedKt < 3 && !state.landed) {
    state.failed = true;
    state.finished = true;
    state.failReason = "Out of fuel, out of runway. A long walk home.";
    out.push("failed");
  }

  const mainGoalDone =
    (m.kind === "rings" && state.ringIndex >= m.rings.length) ||
    (m.kind === "cargo" && state.cargoDropped) ||
    (m.kind === "rescue" && state.circledSeconds >= 8) ||
    m.kind === "storm" || m.kind === "landing";
  if (mainGoalDone && state.landed && !plane.airborne && plane.speedKt < 20) {
    const rollItem = state.checklist.find((c) => c.label.startsWith("Roll out"));
    if (rollItem) rollItem.done = true;
    const hullItem = state.checklist.find((c) => c.label.startsWith("Hull"));
    if (hullItem) hullItem.done = plane.damage < 25;
    state.finished = true;
    const parRate = state.patrol && state.patrol.id === "calm-skies" ? 4 : 2;
    state.score += Math.max(0, Math.round((m.parSeconds - state.elapsed) * parRate));
    state.score += Math.max(0, 300 - Math.round(plane.damage * 6));
    state.score += Math.round(plane.fuel * 2);
    out.push("mission-complete");
  }
  return out;
}

export function starsForScore(state) {
  if (state.failed) return 0;
  const done = state.checklist.filter((c) => c.done).length;
  if (done >= state.checklist.length && state.score >= 700) return 3;
  if (done >= 2) return 2;
  return 1;
}
