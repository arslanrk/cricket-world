import { wristFlow } from "./wrist.js";
export function track(video, feedback, sample) {
  const estimate = wristFlow();
  const frames = [new Uint8Array(96 * 72), new Uint8Array(96 * 72)];
  let lastFrame = -1;
  const canvas = document.createElement("canvas");
  const w = (canvas.width = 96),
    h = (canvas.height = 72);
  const c = canvas.getContext("2d", { willReadFrequently: true });
  let prev,
    previousTime = 0,
    frame,
    active = true;
  function tick(now, metadata) {
    if (!active) return;
    frame = video.requestVideoFrameCallback
      ? video.requestVideoFrameCallback(tick)
      : requestAnimationFrame(tick);
    const mediaTime = metadata?.mediaTime ?? video.currentTime;
    if (video.readyState < 2 || mediaTime === lastFrame) return;
    lastFrame = mediaTime;
    const pose = sample?.(now);
    const dt = now - previousTime;
    previousTime = now;
    c.drawImage(video, 0, 0, w, h);
    const pixels = c.getImageData(0, 0, w, h).data;
    const cur = prev === frames[0] ? frames[1] : frames[0];
    for (let i = 0; i < cur.length; i++)
      cur[i] = (pixels[i * 4] + 2 * pixels[i * 4 + 1] + pixels[i * 4 + 2]) >> 2;
    if (prev && pose) {
      const fast = estimate(prev, cur, w, h, pose, now, dt);
      if (fast) feedback(fast.power, 0, 0, now, fast);
    } else if (prev && dt < 180) {
      let vx = 0,
        vy = 0,
        count = 0,
        change = 0;
      // Match moving patches against the previous frame, ignoring static background.
      for (let y = 14; y < 60; y += 4)
        for (let x = 12; x < 84; x += 4) {
          const i = y * w + x;
          function diff(offset) {
            let sum = 0;
            for (let j = -2; j <= 2; j += 2)
              for (let k = -2; k <= 2; k += 2) {
                const p = i + j * w + k;
                sum += Math.abs(cur[p] - prev[p + offset]);
              }
            return sum;
          }
          let best = diff(0),
            bx = 0,
            by = 0;
          if (best < 170) continue;
          change++;
          const initial = best;
          for (let dy = -8; dy <= 8; dy += 2)
            for (let dx = -10; dx <= 10; dx += 2) {
              const d = diff(dy * w + dx) + 3 * (Math.abs(dx) + Math.abs(dy));
              if (d < best) {
                best = d;
                bx = dx;
                by = dy;
              }
            }
          if (best < initial * 0.65) {
            vx += bx;
            vy += by;
            count++;
          }
        }
      const speed = ((Math.hypot(vx, vy) / Math.max(count, 1)) * 33) / dt;
      const power = Math.min(1, count / 18) * Math.min(1, speed / 3.6);
      feedback(
        change > 160 ? 0 : power,
        vx / Math.max(count, 1),
        vy / Math.max(count, 1),
        now,
      );
    }
    prev = cur;
  }
  tick(performance.now());
  return () => {
    active = false;
    if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
  };
}
