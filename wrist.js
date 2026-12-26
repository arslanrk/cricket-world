import { classify } from "./gestures.js";

// Track coherent displacement within a small patch around the last AI grip.
// Neither a full model pass nor a queue of old images is needed for each frame.
export function wristFlow() {
  let moves = [],
    ax = 0,
    ay = 0,
    anchor = -1,
    updates = [];
  return function estimate(prev, cur, w, h, pose, time, dt) {
    if (!pose?.together || time - pose.time > 180 || dt > 105 || dt < 8) {
      moves = [];
      updates = [];
      ax = ay = 0;
      anchor = -1;
      return null;
    }

    // Replay only displacements newer than this worker result so a late
    // landmark estimate cannot rewind the wrist between two video frames.
    if (anchor !== pose.time) {
      updates = updates.filter((m) => m.time > pose.time);
      ax = updates.reduce((n, m) => n + m.dx, 0);
      ay = updates.reduce((n, m) => n + m.dy, 0);
      anchor = pose.time;
    }
    const scale = pose.span * h;
    const sx = w / (pose.aspect * h);
    const cx = Math.round(pose.wristX * w - ax * scale * sx);
    const cy = Math.round(pose.wristY * h - ay * scale);
    const radius = Math.max(6, Math.min(15, Math.round(scale * 0.39)));
    const step = Math.max(2, Math.round(radius / 4));
    let vx = 0,
      vy = 0,
      count = 0,
      length = 0;
    for (
      let y = Math.max(2, cy - radius);
      y <= Math.min(h - 3, cy + radius);
      y += step
    ) {
      for (
        let x = Math.max(2, cx - radius);
        x <= Math.min(w - 3, cx + radius);
        x += step
      ) {
        const i = y * w + x;
        function cost(offset) {
          let sum = 0;
          for (let a = -2; a <= 2; a += 2)
            for (let b = -2; b <= 2; b += 2) {
              const j = i + a * w + b;
              sum += Math.abs(prev[j] - cur[j + offset]);
            }
          return sum;
        }
        const still = cost(0);
        if (still < 145) continue;
        let best = still,
          bx = 0,
          by = 0;
        for (let dy = -10; dy <= 10; dy += 2) {
          if (y + dy < 2 || y + dy >= h - 2) continue;
          for (let dx = -18; dx <= 18; dx += Math.abs(dy) <= 4 ? 1 : 2) {
            if (x + dx < 2 || x + dx >= w - 2) continue;
            const d = cost(dy * w + dx) + 2 * (Math.abs(dx) + Math.abs(dy));
            if (d < best) {
              best = d;
              bx = dx;
              by = dy;
            }
          }
        }
        if (best > still * 0.64) continue;
        vx -= bx;
        vy -= by;
        count++;
        length += Math.hypot(bx, by);
      }
    }
    if (count < 5 || Math.hypot(vx, vy) < 0.69 * length) {
      moves = [];
      return null;
    }
    const dx = vx / count / (scale * sx),
      dy = vy / count / scale;
    ax += dx;
    ay += dy;
    updates.push({ dx, dy, time });
    moves = moves.filter((m) => time - m.start < 88);
    moves.push({ dx, dy, start: time - dt });
    const mx = moves.reduce((n, m) => n + m.dx, 0),
      my = moves.reduce((n, m) => n + m.dy, 0);
    const distance = Math.hypot(mx, my);
    const speed = (distance * 1000) / (time - moves[0].start);
    const lateral = Math.abs(mx) > 0.56 * Math.abs(my);
    const power = Math.min(1, speed / (lateral ? 4.75 : 5.8));
    const instant = {
      ...pose,
      x: Math.max(-1, Math.min(1, pose.x + ax)),
      y: Math.max(-1, Math.min(1, pose.y + ay)),
      power,
    };
    if (
      distance >= (lateral ? 0.13 : 0.155) &&
      speed >= (lateral ? 2.15 : 2.55) &&
      speed <= 19 &&
      (moves.length > 1 || count >= 9)
    )
      instant.stroke = classify(mx, my, instant.y - 0.52, power, time);
    return instant;
  };
}
