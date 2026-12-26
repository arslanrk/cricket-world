import assert from "node:assert/strict";
import { fieldPlay, radius, centre, positions } from "./fielding.js";
import { struck } from "./physics.js";
const outcomes = new Set();
let count = 0;
for (const power of [1, 2, 4, 6]) {
  for (let i = -60; i <= 60; i++) {
    const dir = i / 50;
    const origin = [
      0.08 * Math.sin(i),
      0.46 + 0.2 * Math.cos(i),
      -1.15 + 0.88 * Math.sin(i),
    ];
    const shot = fieldPlay(origin, dir, power);
    const { target, end, finish, position, collector, runs } = shot;
    const range = Math.hypot(target[0], target[2] - centre);
    outcomes.add(power + "->" + runs);
    assert.ok(finish > end && finish < 6);
    assert.deepEqual(position(end), target);
    if (collector >= 0) {
      const p = shot.runner(collector, end);
      const reach = Math.hypot(p.x - target[0], p.z - target[2]);
      if (p.dive) assert.ok(Math.abs(reach - 1.45) < 1e-6);
      else assert.ok(reach <= 0.9);
      assert.ok(range < radius && runs <= 2 && target[1] < 0.55);
      assert.equal(position(finish)[2], -20);
    } else {
      assert.ok(Math.abs(range - radius) < 0.00001);
      assert.equal(runs, end < struck(origin, dir, power).firstBounce ? 6 : 4);
    }
    positions.forEach(([x, z], id) => {
      const initial = shot.runner(id, 0);
      const chasing = shot.runner(id, end * 0.9);
      assert.equal(initial.x, x);
      assert.equal(initial.z, z);
      assert.ok(Math.hypot(chasing.x - x, chasing.z - z) < 8.3 * end);
      assert.ok(Number.isFinite(chasing.heading));
    });
    count++;
  }
}
for (const outcome of ["4->2", "4->4", "6->6", "1->1", "2->2"])
  assert.ok(outcomes.has(outcome));
console.log(count, "fielding scenarios passed");
