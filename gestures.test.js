import assert from "node:assert/strict";
import { swingTracker } from "./gestures.js";
import { fieldPlay } from "./fielding.js";
import { delivery } from "./physics.js";

function pose(x, y) {
  const data = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.3,
    z: 0,
    visibility: 1,
  }));
  for (let s of [-1, 1]) {
    const i = s > 0 ? 1 : 0;
    data[11 + i].x += s * 0.1;
    data[13 + i].x += s * 0.1 - x * 0.08;
    data[15 + i].x += s * 0.02 - x * 0.2;
    data[15 + i].y -= y * 0.2;
  }
  return data;
}
for (const [type, x, y, dy] of [
  ["Pull", 0.5, -0.15, 0],
  ["Sweep", -0.5, -1.12, 0],
  ["Cover drive", 0.36, -0.52, 0.19],
  ["Straight drive", 0.03, -0.51, 0.5],
]) {
  const sample = swingTracker();
  sample(pose(0, y - dy), 0, 1);
  const { stroke } = sample(pose(x, y), 83, 1);
  assert.equal(stroke.type, type);
  assert.equal(Math.sign(stroke.direction), Math.sign(x));
  assert.ok(stroke.power > 0.6);
  assert.equal(sample(pose(-x, y), 155, 1).stroke, undefined);
  assert.equal(sample([], 160, 1), null);
}
const sample = swingTracker();
for (let i = 0; i < 50; i++)
  assert.equal(sample(pose(i * 0.005, -0.51), i * 34, 1).stroke, undefined);
const apart = pose(0, 0);
apart[15].x = 0;
assert.equal(sample(apart, 1800, 1).together, false);
const high = fieldPlay([0, 0.54, -1], 0.6, 2, true);
assert.equal(high.runs, "W");
assert.ok(high.runner(high.collector, high.end).catching > 0.9);
assert.equal(fieldPlay([0, 0.54, -1], 0, 2, true).runs, 2);
for (let i = 0; i <= 100; i++) {
  const path = delivery(1.18 + (0.23 * i) / 100, 0.08, true);
  const [x, y, z] = path.position(path.impact);
  assert.ok(Math.abs(x - 0.08) < 1e-6 && y <= 0.72 && Math.abs(z) < 1e-6);
}
console.log(
  "Four stroke types, debounce, slow movement, lost pose, catches and spin passed",
);
