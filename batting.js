export function timingLabel(delta, side = false) {
  if (delta == null) return "No swing";
  const error = Math.abs(delta) - (side ? 0.045 : 0);
  if (error <= 0.035) return "Perfect";
  if (error <= 0.085) return "Good";
  return delta < 0 ? "Early" : "Late";
}

// Estimate exit velocity at contact. The fielder simulation decides the score.
export function launchVelocity(hit, incoming, height, lift) {
  const drive = hit.strength / 100;
  const rebound = 0.22 * (incoming - 25);
  const elevation = Math.max(-1, Math.min(1, lift));
  if (hit.loft) return { pace: 20 + 6 * drive + rebound, rise: 6.4 + elevation };
  if (hit.value === 6) return {
    pace: 30 + 7 * drive + rebound,
    rise: 12.4 + 3 * drive + elevation - Math.abs(height - 0.55),
  };
  if (hit.value === 4) return {
    pace: 27 + 11 * drive + rebound,
    rise: 2.5 + elevation + drive,
  };
  return {
    pace: 7 + 18 * drive + rebound,
    rise: 0.5 + drive * (2 + elevation),
  };
}

// Direction is in mirrored camera coordinates. Preserve the side chosen by
// the player even on an early or late hit, including square cuts and sweeps.
export function resolveSwing(dir, power, lift, delta, camera) {
  const side = camera && Math.abs(dir) >= 0.27;
  const error = side ? Math.max(0, Math.abs(delta) - 0.045) : Math.abs(delta);
  if (error > 0.19) return null;
  const quality = 1 - error / 0.19;
  const value =
    quality > 0.69 && power > 0.65 && lift > -0.5
      ? 6
      : quality > 0.49 && power > (side ? 0.43 : 0.48)
        ? 4
        : quality > 0.3
          ? 2
          : 1;
  const direction = side
    ? Math.sign(dir) * Math.min(1.64, Math.abs(dir) * 1.64)
    : dir * 0.88 + delta * 1.7;
  return {
    strength: Math.round(100 * Math.min(1, power) * quality),
    value,
    direction,
    loft: value === 2 && lift > 0.35 && power > 0.68,
    side,
  };
}

// Refine a single swing while the blade is approaching the ball. A follow-
// through or the return to guard must never start a second shot.
export function refineSwing(first, next) {
  if (!first || !next || next.time < first.time || next.time - first.time > 72)
    return first;
  const wide = Math.abs(next.direction) >= 0.27;
  const wasWide = Math.abs(first.direction) >= 0.27;
  if (!wide || (wasWide && first.direction * next.direction < 0)) return first;
  if (next.power < first.power * 0.72) return first;
  const better =
    !wasWide || Math.abs(next.direction) > Math.abs(first.direction) + 0.07;
  return {
    ...(better ? next : first),
    time: first.time,
    power: Math.max(first.power, next.power),
  };
}
