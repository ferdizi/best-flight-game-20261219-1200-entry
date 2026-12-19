// Flight model: throttle, pitch and bank discipline drive speed, climb and
// turns; flying slow stalls, flying thirsty empties the tank, and meeting the
// ground hard bends the airframe. Events are returned for sound and scoring.

import { FLIGHT, clamp, rad, wrapAngle } from "./config.js";
import { heightAt, isOnRunway, RUNWAY } from "./terrain.js";

export function createPlane(spawn = {}) {
  return {
    x: spawn.x ?? RUNWAY.x - 380,
    y: spawn.y ?? RUNWAY.height + 3,
    z: spawn.z ?? RUNWAY.z,
    heading: spawn.heading ?? Math.PI / 2,
    pitch: spawn.pitch ?? 0,
    roll: spawn.roll ?? 0,
    speedKt: spawn.speedKt ?? 0,
    throttle: spawn.throttle ?? 0,
    verticalMs: 0,
    fuel: spawn.fuel ?? 100,
    damage: spawn.damage ?? 0,
    gearDown: spawn.gearDown ?? true,
    flaps: spawn.flaps ?? 0,
    airborne: spawn.airborne ?? false,
    stalled: false,
    cargo: spawn.cargo ?? false,
    propAngle: 0,
    gForce: 1,
  };
}

export function forwardVector(plane) {
  const cp = Math.cos(plane.pitch);
  return {
    x: Math.sin(plane.heading) * cp,
    y: Math.sin(plane.pitch),
    z: -Math.cos(plane.heading) * cp,
  };
}

export function altitudeAglM(plane) {
  return plane.y - Math.max(0, heightAt(plane.x, plane.z));
}

export function stepPlane(plane, input, dt, upgrades, wind) {
  const events = [];
  const engineLevel = upgrades.engine || 0;
  const maxSpeed = FLIGHT.maxSpeedKt + engineLevel * 14;
  const fuelCapacity = 100 * (1 + (upgrades.tank || 0) * 0.35);

  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) plane.throttle = Math.min(plane.throttle, 0.04);

  const targetRoll = input.bank * rad(58);
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  const pitchInput = input.pitch;
  plane.pitch = clamp(
    plane.pitch + pitchInput * FLIGHT.pitchRate * dt * (plane.airborne ? 1 : 0.25),
    rad(-38), rad(34),
  );
  if (!input.pitchHeld) plane.pitch += (0 - plane.pitch) * dt * 0.35;

  const speedMs = plane.speedKt * 0.5144;
  const liftSpeed = FLIGHT.stallSpeedKt - plane.flaps * 7 - (upgrades.wing || 0) * 4;
  plane.stalled = plane.airborne && plane.speedKt < liftSpeed;
  if (plane.stalled) {
    plane.pitch = clamp(plane.pitch - dt * 0.55, rad(-42), rad(34));
    plane.roll += Math.sin(performance.now() * 0.02) * dt * 0.35;
    if (!plane._stallWarned) { events.push("stall"); plane._stallWarned = true; }
  } else plane._stallWarned = false;

  // Energy: engine pushes, drag and climbing bleed, diving pays back.
  const thrust = plane.throttle * (34 + engineLevel * 5);
  const drag = 0.0019 * plane.speedKt * plane.speedKt
    + (plane.gearDown ? 2.6 : 0) + plane.flaps * 2.2;
  const gravityTrade = -Math.sin(plane.pitch) * 46;
  plane.speedKt = clamp(
    plane.speedKt + (thrust - drag + gravityTrade) * dt * 0.62,
    0, maxSpeed + 34,
  );

  if (plane.airborne) {
    const turn = Math.tan(clamp(plane.roll, rad(-62), rad(62)))
      * FLIGHT.turnRate * clamp(120 / Math.max(45, plane.speedKt), 0.45, 1.5);
    plane.heading = wrapAngle(plane.heading + turn * dt);
    plane.gForce = 1 / Math.max(0.42, Math.cos(plane.roll));
  } else {
    plane.heading = wrapAngle(plane.heading + input.bank * dt * 0.28
      * clamp(plane.speedKt / 40, 0, 1));
    plane.gForce = 1;
  }

  const fwd = forwardVector(plane);
  const climb = plane.airborne
    ? fwd.y * speedMs - (plane.stalled ? 7.5 : 0)
    : 0;
  plane.verticalMs = climb;
  plane.x += (fwd.x * speedMs + wind.x) * dt;
  plane.z += (fwd.z * speedMs + wind.z) * dt;
  plane.y += climb * dt;
  plane.y = Math.min(plane.y, FLIGHT.maxAltitudeM);

  const burn = plane.throttle * plane.throttle * 0.34 + 0.012;
  plane.fuel = clamp(plane.fuel - (burn * dt * 100) / fuelCapacity, 0, 100);
  plane.propAngle += dt * (6 + plane.throttle * 55);

  settleOnGround(plane, dt, upgrades, events);
  return events;
}

function settleOnGround(plane, dt, upgrades, events) {
  const groundY = Math.max(0, heightAt(plane.x, plane.z)) + 3;
  const onStrip = isOnRunway(plane.x, plane.z);
  const liftSpeed = FLIGHT.stallSpeedKt - plane.flaps * 7 + 4;

  if (!plane.airborne && plane.speedKt > liftSpeed && plane.pitch > rad(4)) {
    plane.airborne = true;
    plane.y = groundY + 2;
    events.push("takeoff");
    return;
  }
  if (plane.y > groundY + 0.5) {
    if (plane.airborne) return;
    plane.y = groundY;
    return;
  }

  const wasAirborne = plane.airborne;
  const sink = -plane.verticalMs;
  plane.y = groundY;
  plane.airborne = false;
  plane.pitch += (0 - plane.pitch) * Math.min(1, dt * 6);
  plane.roll += (0 - plane.roll) * Math.min(1, dt * 6);

  if (wasAirborne) {
    const armor = 1 - (upgrades.armor || 0) * 0.3;
    let hurt = 0;
    if (!plane.gearDown) hurt += 34;
    if (sink > 4.5) hurt += (sink - 4.5) * 7;
    if (Math.abs(plane.roll) > rad(14)) hurt += 12;
    if (!onStrip && plane.speedKt > 58) hurt += 16;
    if (plane.speedKt > 118) hurt += 10;
    hurt *= armor;
    if (hurt > 1) {
      plane.damage = clamp(plane.damage + hurt, 0, 100);
      events.push(plane.damage >= 100 ? "wrecked" : "hard-landing");
    } else events.push(onStrip ? "smooth-landing" : "field-landing");
    plane._touchdownSink = sink;
    plane._touchdownSpeed = plane.speedKt;
    plane._touchdownOnStrip = onStrip;
  }

  // Rolling friction and wheel brake.
  const friction = onStrip ? 1.6 : 5.5;
  plane.speedKt = Math.max(0, plane.speedKt - friction * dt
    - (plane._braking ? 26 * dt : 0));
  if (plane.throttle < 0.08 && plane.speedKt < 2) plane.speedKt = 0;
}

export function windForMission(mission, timeSeconds) {
  const base = mission?.windKt || 0;
  const gust = mission?.gustKt || 0;
  const dir = mission?.windDir ?? 0.8;
  const strength = (base + gust * Math.sin(timeSeconds * 0.7)
    + gust * 0.6 * Math.sin(timeSeconds * 1.9 + 2)) * 0.5144;
  return { x: Math.sin(dir) * strength, z: -Math.cos(dir) * strength, kt: strength / 0.5144 };
}
