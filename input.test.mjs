import { chromium } from "playwright";
import assert from "node:assert/strict";
// Feed the real browser input loop synthetic wrist frames while holding the
// next pose result back, then release a duplicate gesture from the worker.
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 580 } });
  await page.goto("http://localhost:5173/");
  const result = await page.evaluate(async () => {
    const { cameraInput } = await import("/camera.js");
    const video = document.createElement("canvas");
    video.width = 96;
    video.height = 72;
    const ctx = video.getContext("2d");
    let tick, worker;
    Object.assign(video, {
      readyState: 4,
      videoWidth: 96,
      videoHeight: 72,
      currentTime: 0,
      requestVideoFrameCallback(cb) {
        tick = cb;
        return 1;
      },
      cancelVideoFrameCallback() {
        tick = null;
      },
    });
    const overlay = document.createElement("canvas");
    const label = document.createElement("small");
    const outputs = [];
    const OriginalWorker = window.Worker;
    window.Worker = class {
      constructor() {
        worker = this;
      }
      postMessage(data) {
        data.image?.close();
      }
      terminate() {}
    };
    const stop = cameraInput(video, overlay, label, (pose, power, stroke) =>
      outputs.push({ x: pose?.x, hit: !!stroke }),
    );
    const start = performance.now();
    const landmarks = (x) =>
      Array.from({ length: 33 }, (_, i) => ({
        x:
          i === 11
            ? 0.3875
            : i === 12
              ? 0.6125
              : i === 15 || i === 16
                ? x
                : 0.5,
        y: i === 15 || i === 16 ? 0.5 : 0.34,
        z: 0,
        visibility: 1,
      }));
    function frame(ms, x) {
      ctx.clearRect(0, 0, 96, 72);
      for (let i = -9; i <= 9; i++)
        for (let j = -9; j <= 9; j++) {
          const shade = 90 + (((i + 12) * 77 + (j + 12) * 111) % 155);
          ctx.fillStyle = "rgb(" + shade + "," + shade + "," + shade + ")";
          ctx.fillRect(x + i, 36 + j, 1, 1);
        }
      tick(start + ms, { mediaTime: ms / 1e3 });
    }
    worker.onmessage({ data: { ready: true } });
    frame(1, 48);
    worker.onmessage({ data: { landmarks: landmarks(0.5), time: start + 1 } });
    frame(34, 48);
    frame(67, 44);
    const before = outputs.length;
    worker.onmessage({ data: { landmarks: landmarks(0.5), time: start + 34 } });
    const after = outputs.length;
    frame(100, 40);
    worker.onmessage({
      data: { landmarks: landmarks(40 / 96), time: start + 100 },
    });
    stop();
    window.Worker = OriginalWorker;
    return { outputs, before, after, stopped: tick === null };
  });
  console.log(result);
  assert.equal(result.outputs[result.before - 1].hit, true);
  assert.equal(result.before, result.after);
  assert.ok(
    result.outputs[result.after].x > result.outputs[result.before - 1].x,
  );
  assert.equal(result.outputs.filter((v) => v.hit).length, 1);
  assert.ok(result.stopped);
} finally {
  await browser.close();
}
