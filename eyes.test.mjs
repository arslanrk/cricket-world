import { chromium } from "playwright";
import assert from "node:assert/strict";
import { headTracker } from "./eyes.js";
const h = headTracker();
const sample = (x, nose) =>
  Object.assign([], {
    0: { x: nose, y: 0.29, visibility: 1 },
    7: { x: x + 0.05, y: 0.29, visibility: 1 },
    8: { x: x - 0.05, y: 0.29, visibility: 1 },
  });
assert.equal(h(sample(0.5, 0.5), 1).x, 0);
assert.ok(h(sample(0.45, 0.43), 1).x > 0);
assert.ok(h(sample(0.45, 0.43), 1).yaw > 0);
assert.equal(h([], 1), null);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1180, height: 690 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto("http://localhost:5173/");
  await p.waitForTimeout(600);
  const shot = () => p.screenshot({ type: "jpeg" });
  const start = await shot();
  await p.mouse.move(220, 240);
  await p.mouse.down();
  await p.mouse.move(890, 190, { steps: 5 });
  await p.waitForTimeout(350);
  assert.ok(!(await shot()).equals(start));
  await p.mouse.up();
  await p.click("#keys");
  await p.keyboard.press("v");
  assert.equal(await p.locator("#view").innerText(), "Broadcast");
  await p.click("#view");
  assert.equal(await p.locator("#view").innerText(), "Batter");
  await p.click("#sound");
  assert.equal(
    await p.locator("#sound").getAttribute("aria-label"),
    "Enable sound",
  );
  await p.click("#sound");
  if (await p.locator("#full").isVisible()) {
    await p.click("#full");
    await p.waitForFunction(() => document.fullscreenElement !== null);
    await p.click("#full");
    await p.waitForFunction(() => !document.fullscreenElement);
  }
  await p.click("#pause");
  assert.equal(await p.locator("h1").innerText(), "Game paused");
  assert.deepEqual(errors, []);
  console.log(
    "Head tracking, drag look, view changes, audio controls, fullscreen and pause passed",
  );
} finally {
  await browser.close();
}
