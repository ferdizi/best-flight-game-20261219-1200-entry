// Keyboard and mouse input, translated into the gentle axes the flight model
// reads: pitch, bank and throttle, plus one-shot actions for gear, flaps,
// cargo drop, camera, pause and mute.

export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.onAction = onAction;
    this.mouseSteer = { active: false, x: 0, y: 0 };
    canvas.tabIndex = 0;
    window.addEventListener("keydown", (event) => this.keyDown(event));
    window.addEventListener("keyup", (event) => this.keys.delete(event.code));
    canvas.addEventListener("pointerdown", (event) => {
      this.mouseSteer.active = true;
      this.updateMouse(canvas, event);
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (this.mouseSteer.active) this.updateMouse(canvas, event);
    });
    const release = () => { this.mouseSteer.active = false; this.mouseSteer.x = 0; this.mouseSteer.y = 0; };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
  }

  updateMouse(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    this.mouseSteer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    this.mouseSteer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  }

  keyDown(event) {
    const gameKeys = [
      "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
      "KeyW", "KeyA", "KeyS", "KeyD",
    ];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.keys.add(event.code);
    const actions = {
      KeyG: "gear", KeyT: "flaps", KeyC: "camera", KeyP: "pause", KeyH: "photo",
      KeyM: "mute", Space: "drop", Enter: "confirm", Escape: "back",
      Digit1: "mission-0", Digit2: "mission-1", Digit3: "mission-2",
      Digit4: "mission-3", Digit5: "mission-4", Digit6: "mission-5",
      Digit7: "mission-6", Digit8: "mission-7",
    };
    if (actions[event.code]) this.onAction(actions[event.code]);
  }

  axes() {
    const has = (...codes) => codes.some((code) => this.keys.has(code));
    let pitch = 0;
    let bank = 0;
    if (has("KeyW", "ArrowUp")) pitch -= 1;
    if (has("KeyS", "ArrowDown")) pitch += 1;
    if (has("KeyA", "ArrowLeft")) bank -= 1;
    if (has("KeyD", "ArrowRight")) bank += 1;
    if (this.mouseSteer.active) {
      bank += Math.max(-1, Math.min(1, this.mouseSteer.x * 1.4));
      pitch += Math.max(-1, Math.min(1, -this.mouseSteer.y * 1.2));
    }
    let throttleDelta = 0;
    if (has("ShiftLeft", "ShiftRight", "KeyR")) throttleDelta += 1;
    if (has("ControlLeft", "ControlRight", "KeyF")) throttleDelta -= 1;
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      pitchHeld: pitch !== 0,
      bank: Math.max(-1, Math.min(1, bank)),
      throttleDelta,
      braking: has("Space"),
    };
  }
}

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

export function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}
