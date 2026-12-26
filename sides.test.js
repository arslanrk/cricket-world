import { swingTracker, classify } from "./gestures.js";
import { resolveSwing, refineSwing } from "./batting.js";
import { fieldPlay } from "./fielding.js";
import { wristFlow } from "./wrist.js";
import assert from "node:assert/strict";
function pose(x, hidden, shift = 0) {
  const joints = Array.from({ length: 33 }, () => ({
    x: 0.5 - shift * 0.2,
    y: 0.34,
    z: 0,
    visibility: 1,
  }));
  for (let i = 0; i < 2; i++) {
    const sign = i ? 1 : -1;
    joints[11 + i].x += 0.1 * sign;
    joints[13 + i].x += 0.086 * sign - 0.08 * x;
    joints[15 + i].x += 0.02 * sign - 0.2 * x;
    joints[15 + i].y = 0.44;
  }
  if (hidden) {
    joints[hidden].visibility = 0.1;
    joints[hidden - 2].visibility = 0.1;
  }
  return joints;
}
for (const sign of [-1, 1]) {
  for (const hidden of [undefined, 15, 16]) {
    const tracker = swingTracker();
    tracker(pose(0), 100, 1);
    const out = tracker(pose(sign * 0.19, hidden, sign * 0.05), 160, 1).stroke;
    assert.ok(out && out.direction * sign > 0.94);
    assert.ok(out.power > 0.65);
    for (const delta of [-0.09, 0, 0.09]) {
      const hit = resolveSwing(out.direction, out.power, out.lift, delta, true);
      const play = fieldPlay([0, 0.51, -1], hit.direction, hit.value, hit.loft);
      assert.equal(play.runs, 6);
      assert.ok(play.dx * sign > 0.95);
    }
    if (hidden) assert.equal(tracker(pose(0.4, hidden), 280, 1), null);
  }
  const slow = resolveSwing(sign, 0.6, 0, 0.105, true);
  assert.equal(fieldPlay([0, 0.52, -1], slow.direction, slow.value).runs, 4);
  const weak = classify(0.02, 0.21, -0.5, 0.36, 120);
  const fast = classify(0.4 * sign, 0.04, -0.5, 0.92, 152);
  const combined = refineSwing(weak, fast);
  assert.equal(combined.time, 120);
  assert.equal(combined.direction, fast.direction);
  assert.equal(combined.power, 0.92);
  assert.equal(
    refineSwing(combined, { ...fast, direction: -fast.direction }),
    combined,
  );
  const sample = swingTracker();
  sample(pose(0), 100, 1);
  assert.equal(
    sample(pose(0, undefined, sign * 0.24), 150, 1).stroke,
    undefined,
  );
}
assert.equal(resolveSwing(0, 0.7, 1, 0, true).direction, 0);
assert.equal(resolveSwing(0, 0.7, 1, 0.11, true).value, 2);
assert.equal(resolveSwing(1, 0.7, 1, 0.24, true), null);
function frame(x) {
  const buf = new Uint8Array(96 * 72);
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++)
      buf[(36 + j) * 96 + i + x] = 80 + (((i + 9) * 67 + (j + 9) * 131) % 160);
  return buf;
}
const grip = {
  wristX: 0.5,
  wristY: 0.5,
  x: 0,
  y: 0,
  span: 0.32,
  aspect: 4 / 3,
  time: 1000,
  together: true,
};
for (const sign of [-1, 1])
  for (const dist of [5, 6, 9, 12, 15, 16, 17, 18]) {
    const result = wristFlow()(
      frame(48),
      frame(48 - sign * dist),
      96,
      72,
      grip,
      1050,
      50,
    );
    assert.ok(
      result?.stroke?.direction * sign > 0.9,
      "Missed wrist displacement " + sign * dist,
    );
  }
console.log(
  "Side timing, occlusion, direction, power and straight drive tests passed",
);
