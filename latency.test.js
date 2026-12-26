import { swingTracker } from "./gestures.js";
function pose(x, y = -0.5) {
  const pts = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.3,
    z: 0,
    visibility: 1,
  }));
  for (let i = 0; i < 2; i++) {
    const sign = i ? 1 : -1;
    pts[i + 11].x += sign * 0.1;
    pts[i + 13].x += sign * 0.1 - x * 0.08;
    pts[i + 15].x += sign * 0.02 - x * 0.2;
    pts[i + 15].y -= y * 0.2;
  }
  return pts;
}
export function latency(tracker, fps, speed) {
  const sample = tracker();
  for (let k = -fps; k <= fps; k++) {
    const t = (k * 1000) / fps;
    const result = sample(pose(Math.max(0, (t * speed) / 1000)), 1000 + t, 1);
    if (result.stroke) return Math.round(t);
  }
  return Infinity;
}
for (const rate of [15, 30, 60]) {
  console.log(
    rate,
    "fps, onset in ms at 3, 5 and 8 shoulder widths per second",
    [3, 5, 8].map((speed) => latency(swingTracker, rate, speed)),
  );
}

import assert from "node:assert/strict";
import { wristFlow } from "./wrist.js";
for (const [rate, limit] of [
  [15, 68],
  [30, 34],
  [60, 34],
]) {
  assert.ok(latency(swingTracker, rate, 5) <= limit);
}
function patch(x, y) {
  const pixels = new Uint8Array(96 * 72);
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++)
      pixels[(j + y) * 96 + x + i] =
        90 + (((i + 12) * 77 + (j + 12) * 111) % 155);
  return pixels;
}
const grip = {
  wristX: 0.5,
  wristY: 0.5,
  x: 0,
  y: 0,
  span: 0.3,
  aspect: 4 / 3,
  time: 1000,
  together: true,
};
const detect = wristFlow();
const image = patch(48, 36);
const move = detect(image, patch(44, 36), 96, 72, grip, 1033, 33);
console.log("Wrist patch classified on the first moving frame");
assert.ok(move.stroke.direction > 0);
assert.equal(detect(image, image, 96, 72, grip, 1066, 33), null);
assert.equal(
  detect(image, patch(44, 36), 96, 72, { ...grip, together: false }, 1099, 33),
  null,
);
assert.equal(detect(image, patch(44, 36), 96, 72, grip, 1400, 33), null);
