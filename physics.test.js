import { delivery, struck } from "./physics.js";
import assert from "node:assert/strict";
for (let i = 0; i <= 100; i++) {
  const duration = 0.93 + (0.23 * i) / 100;
  const line = (i % 2 ? 1 : -1) * 0.11;
  const path = delivery(duration, line);
  const [x, y, z] = path.position(path.impact);
  assert.ok(Math.abs(z) < 1e-6 && Math.abs(x - line) < 1e-6 && y < 0.72);
  assert.ok(path.hasBounced(duration));
  const contact = path.position(duration + 0.08);
  for (const value of [1, 2, 4, 6]) {
    const trajectory = struck(contact, 0.75, value);
    assert.ok(trajectory(0).every((v, i) => Math.abs(v - contact[i]) < 1e-10));
    for (let t = 0; t < 3; t += 0.02) {
      const [a, b, c] = trajectory(t);
      assert.ok(a >= contact[0] && b >= 0.066 && c <= contact[2]);
    }
  }
}
console.log("101 deliveries and 404 shot paths passed");
