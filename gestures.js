const clamp = (n, min = -1, max = 1) => Math.max(min, Math.min(max, n));

export function classify(dx, dy, height, power, time, rotation = 0) {
  const distance = Math.hypot(dx, dy);
  const horizontal = Math.abs(dx) > Math.abs(dy) * 1.13;
  const lateral = Math.abs(dx) > 0.56 * Math.abs(dy);
  const type =
    horizontal && height < -0.89
      ? "Sweep"
      : horizontal && height > -0.38
        ? "Pull"
        : lateral
          ? "Cover drive"
          : "Straight drive";
  const direction =
    type === "Straight drive"
      ? clamp(dx * 0.6 + rotation * 0.2)
      : clamp(Math.atan2(dx, Math.abs(dy)) / (Math.PI / 2) + rotation * 0.055);
  return { type, direction, lift: dy / distance, power, time };
}

export function swingTracker() {
  let history = [],
    last = -Infinity,
    span = 0,
    pair = null;
  return (points, time, aspect = 4 / 3) => {
    if (!points || ![11, 12].every((i) => points[i]?.visibility > 0.42)) {
      history = [];
      return null;
    }
    const [a, b, left, right, l, r] = points.slice(11, 17);
    const width = Math.hypot(
      (a.x - b.x) * aspect,
      a.y - b.y,
      (a.z - b.z) * aspect * 0.65,
    );
    if (width < 0.075 || width > 0.99) {
      history = [];
      return null;
    }
    span = span ? span * 0.86 + width * 0.14 : width;
    const sx = (a.x + b.x) / 2,
      sy = (a.y + b.y) / 2;

    // On a cross-body swing the front wrist often hides the other one.
    // Retain the last measured grip offset only while the same grip is recent.
    const seen = (p) => p?.visibility > 0.42;
    let wristX, wristY;
    const both = seen(l) && seen(r);
    if (both) {
      wristX = (l.x + r.x) / 2;
      wristY = (l.y + r.y) / 2;
    } else if (pair && time - pair.time <= 140 && (seen(l) || seen(r))) {
      const hand = seen(l) ? l : r,
        sign = seen(l) ? 1 : -1;
      wristX = hand.x + sign * pair.x;
      wristY = hand.y + sign * pair.y;
    } else {
      history = [];
      return null;
    }
    const grip = {
      x: ((sx - wristX) * aspect) / span,
      y: (sy - wristY) / span,
      turn: ((a.z - b.z) * aspect) / span,
      elbows:
        seen(left) && seen(right)
          ? ((sx - (left.x + right.x) / 2) * aspect) / span
          : null,
      sx,
      time,
    };
    const together =
      !both || Math.hypot((l.x - r.x) * aspect, l.y - r.y) < span * 0.94;
    if (both)
      pair = together ? { x: wristX - l.x, y: wristY - l.y, time } : null;
    const stance = {
      x: clamp(grip.x),
      y: clamp(grip.y + 0.52),
      turn: clamp(grip.turn),
      power: 0,
      together,
      wristX,
      wristY,
      span,
      aspect,
      time,
    };
    if (!together) {
      history = [];
      return stance;
    }
    history = history.filter((p) => time - p.time < 155);
    // Prefer the shortest reliable movement. This excludes the stationary
    // frames before a swing without amplifying tiny landmark fluctuations.
    for (let i = history.length - 1; i >= 0; i--) {
      const prev = history[i],
        dt = time - prev.time;
      if (dt < 12) continue;

      // Retain part of a matching shoulder turn without triggering on body sway.
      const relative = grip.x - prev.x,
        shift = ((prev.sx - grip.sx) * aspect) / span;
      const dx =
        relative +
        (shift * relative > 0
          ? Math.sign(relative) *
            Math.min(Math.abs(relative) * 0.45, Math.abs(shift) * 0.65)
          : 0);
      const dy = grip.y - prev.y;
      const lateral = Math.abs(dx) > 0.56 * Math.abs(dy);
      const distance = Math.hypot(dx, dy),
        speed = (distance * 1000) / dt;
      const rotation = clamp(grip.turn - prev.turn);
      const effort =
        grip.elbows === null || prev.elbows === null
          ? 0
          : Math.abs(grip.elbows - prev.elbows);
      if (distance < 0.055) continue;
      const power = clamp(
        (speed + 0.6 * Math.abs(rotation) + effort) / (lateral ? 4.75 : 5.8),
        0,
        1,
      );
      stance.power = Math.max(stance.power, power);
      if (
        speed < (lateral ? 1.78 : 2.05) ||
        distance < (lateral ? 0.128 : 0.145) ||
        speed > 25
      )
        continue;
      // A single-frame jump needs corroboration from the arms or a longer path.
      if (effort < 0.025 && distance < (lateral ? 0.165 : 0.21) && dt < 48)
        continue;
      const candidate = classify(dx, dy, grip.y, power, time, rotation);
      if (time - last < 285) {
        if (time - last <= 72) stance.refinement = candidate;
        break;
      }
      stance.stroke = candidate;
      last = time;
      break;
    }
    history.push(grip);
    return stance;
  };
}
