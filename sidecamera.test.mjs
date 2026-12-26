import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 900, height: 640 } });
  p.on("pageerror", console.error);
  await p.addInitScript(() => {
    window.ms = 1000;
    performance.now = () => window.ms;
    const rnd = Math.random;
    Math.random = () => (window.fix ? 0.5 : rnd());
    window.Worker = class {
      constructor() {
        window.detector = this;
      }
      postMessage(d) {
        if (d.image) d.image.close();
        else this.onmessage({ data: { ready: true } });
      }
      terminate() {}
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement("canvas");
      c.width = 400;
      c.height = 400;
      setInterval(() => c.getContext("2d").fillRect(0, 0, 400, 400), 34);
      return c.captureStream(30);
    };
    window.pose = (t, x, hidden) => {
      window.ms = t;
      const landmarks = Array.from({ length: 33 }, () => ({
        x: 0.5,
        y: 0.34,
        z: 0,
        visibility: 1,
      }));
      for (let i = 0; i < 2; i++) {
        const sign = i ? 1 : -1;
        landmarks[i + 11].x += 0.1 * sign;
        landmarks[i + 13].x += 0.09 * sign - 0.08 * x;
        landmarks[i + 15].x += 0.02 * sign - 0.2 * x;
        landmarks[i + 15].y = 0.44;
      }
      if (hidden) {
        landmarks[hidden].visibility = 0.1;
        landmarks[hidden - 2].visibility = 0.1;
      }
      window.detector.onmessage({ data: { time: t, landmarks } });
    };
  });

  await p.goto("http://localhost:5173");
  await p.click("#enable");
  await p.locator("#skip").waitFor();
  await p.evaluate(() => pose(1100, 0, 15));
  assert.match(await p.locator("#cue").innerText(), /Show both/);
  await p.evaluate(() => {
    for (let t = 1200; t <= 2200; t += 200) pose(t, 0);
  });
  assert.ok(await p.locator("#skip").isVisible());
  await p.evaluate(() => pose(2400, 0));
  assert.ok(await p.locator("#power").isVisible());
  for (const [side, speed, score] of [
    [-1, 0.28, 6],
    [1, 0.17, 4],
  ]) {
    await p.goto("http://localhost:5173");
    await p.evaluate(() => (window.fix = true));
    await p.click("#enable");
    await p.click("#skip");
    await p.locator("#live").waitFor();
    await p.evaluate(
      ([s, dx]) => {
        pose(5850, 0);
        pose(5920, s * dx, s > 0 ? 15 : 16);
      },
      [side, speed],
    );
    await p.evaluate(() => (window.ms = 6950));
    await p.waitForTimeout(300);
    console.log(await p.locator("b").innerText());
    assert.ok(
      (await p.locator("b").innerText()).includes(side < 0 ? "←" : "→"),
    );
    await p.evaluate(() => (window.ms = 8300));
    await p.waitForTimeout(300);
    console.log(await p.locator("body").innerText());
    assert.ok(
      Number(await p.locator("#power").getAttribute("aria-valuenow")) > 0,
    );
    assert.equal(await p.locator("#runs").innerText(), score + "/0");
  }
} finally {
  await b.close();
}
