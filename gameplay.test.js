import assert from "node:assert/strict";
import { bowl, deliveries } from "./physics.js";
import { launchVelocity, resolveSwing, timingLabel } from "./batting.js";
import { fieldPlay } from "./fielding.js";

for (const sign of [-1, 1]) {
  assert.equal(timingLabel(sign * 0.03), "Perfect");
  assert.equal(timingLabel(sign * 0.06), "Good");
  assert.equal(timingLabel(sign * 0.06, true), "Perfect");
  assert.equal(timingLabel(sign * 0.12), sign < 0 ? "Early" : "Late");
  assert.equal(resolveSwing(0, 1, 1, sign * 0.2, false), null);
}
assert.equal(timingLabel(null), "No swing");

let count = 0;
for (const [i, profile] of deliveries.entries()) {
  for (const r of [0, 0.5, 0.999]) {
    const pick = [(i + 0.5) / deliveries.length];
    const ball = bowl(null, () => pick.shift() ?? r);
    assert.equal(ball.name, profile.name);
    assert.notEqual(bowl(ball.name, () => r).name, ball.name);
    assert.equal(ball.hitsStumps, ball.name !== "Bouncer");
    assert.ok(ball.hasBounced(ball.duration));
    assert.ok(Math.abs(ball.position(ball.impact)[2]) < 1e-6);
    for (const delta of [-0.18, -0.09, 0, 0.07, 0.15]) {
      const origin = ball.position(Math.min(ball.duration + delta + 0.095, ball.impact - 0.001));
      for (const dir of [-1, 0, 1]) {
        const hit = resolveSwing(dir, 1, 1, delta, false);
        const launch = launchVelocity(hit, ball.pace, origin[1], 1);
        const play = fieldPlay(origin, hit.direction, hit.value, hit.loft, launch);
        assert.ok(Number.isFinite(play.end));
        if (delta === 0) assert.equal(play.runs, 6);
        count++;
      }
    }
  }
}
const hit = resolveSwing(0, 1, 1, 0, false);
assert.ok(launchVelocity(hit, 28, 0.5, 1).pace > launchVelocity(hit, 22, 0.5, 1).pace);
assert.ok(launchVelocity(hit, 25, 0.5, 1).rise > launchVelocity(hit, 25, 0.5, 0).rise);
console.log(count, "delivery and swing combinations passed");
