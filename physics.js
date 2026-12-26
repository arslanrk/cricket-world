// Game time eases near the batter so a webcam has time to register contact.
// The physical ball follows two ballistic arcs separated by a lossy bounce.
// Length is the fraction of the distance to the batter before bouncing.
export const deliveries = [
  { name: "Yorker", time: 0.96, length: 0.91 },
  { name: "In-swing", time: 1, length: 0.72, bend: -0.32 },
  { name: "Out-swing", time: 1, length: 0.72, bend: 0.32 },
  { name: "Slower ball", time: 1.24, length: 0.74 },
  { name: "Good length", time: 1.045, length: 0.69 },
  { name: "Off spin", time: 1.29, length: 0.7, turn: 0.38 },
  { name: "Leg spin", time: 1.29, length: 0.7, turn: -0.38 },
  { name: "Bouncer", time: 0.98, length: 0.49, short: true },
];

export function bowl(previous, random = Math.random) {
  const choices = deliveries.filter((p) => p.name !== previous);
  const profile = choices[Math.floor(random() * choices.length)];
  const duration = profile.time + (random() - 0.5) * 0.12;
  const line = (random() - 0.5) * 0.22;
  return delivery(duration, line, !!profile.turn, profile, random);
}

export function delivery(duration, line, spin = false, profile = {}, random = Math.random) {
  const length = (profile.length ?? 0.7) + (random() - 0.5) * 0.06;
  const turn = profile.turn ?? (spin ? (random() < 0.5 ? -1 : 1) * 0.34 : 0);
  const bend = (profile.bend ?? 0) + (random() - 0.5) * 0.12;
  const flight = 0.68 + (duration - 0.93) * 0.58;
  const bounce = length * flight;
  const g = 9.81;
  const releaseVelocity = (0.066 - 2.1) / bounce + (g * bounce) / 2;
  // Set a higher rebound for short balls so they clear the bails.
  const atStumps = 20 / 18.6;
  const remaining = flight * atStumps - bounce;
  const rebound = profile.short
    ? (1.1 + random() * 0.18) / remaining + g * remaining / 2
    : Math.min(
        (g * bounce - releaseVelocity) * (0.48 + random() * 0.12),
        0.61 / remaining + (g * remaining) / 2,
      );
  const progress = (t) => {
    const u = t / duration;
    return u < 1 ? u * (1 + 0.69 * (1 - u)) : 1 + 0.31 * (u - 1);
  };
  const position = (t) => {
    const u = progress(t),
      s = u * flight,
      d = s - bounce;
    const y =
      d < 0
        ? 2.1 + releaseVelocity * s - (g * s * s) / 2
        : 0.066 + rebound * d - (g * d * d) / 2;
    return [
      0.41 +
        ((line - 0.41) * u) / atStumps +
        4 * bend * u * (atStumps - u) +
        turn * (u < length ? u / length : (atStumps - u) / (atStumps - length)),
      Math.max(0.066, y),
      -20 + 18.6 * u,
    ];
  };
  const impact = duration * (1 + 1.4 / (18.6 * 0.31));
  const [x, y] = position(impact);
  return {
    name: profile.name,
    duration,
    hitsStumps: Math.abs(x) <= 0.15 && y <= 0.75,
    pace: 18.6 / flight,
    impact,
    position,
    spin,
    hasBounced: (t) => progress(t) >= length,
  };
}
export function struck(origin, dir, runs, loft = false, launch) {
  const angle = dir * 0.91;
  const pace = launch?.pace ?? (loft ? 23 : [0, 10, 17, 0, 35, 0, 34][runs]);
  const rise = launch?.rise ?? (loft ? 7.1 : [0, 0.7, 2.6, 0, 4.1, 0, 15.2][runs]);
  const trajectory = (seconds) => {
    let t = seconds,
      y = origin[1] - 0.066,
      vy = rise;
    // Solve for each ground contact before integrating the remaining time.
    for (let i = 0; i < 6; i++) {
      const touch = (vy + Math.sqrt(vy * vy + 19.62 * y)) / 9.81;
      if (t < touch) break;
      t -= touch;
      y = 0;
      vy = (9.81 * touch - vy) * 0.46;
    }
    const distance =
      runs < 4
        ? (pace * (1 - Math.exp(-seconds * 0.52))) / 0.52
        : (pace * Math.log1p(0.22 * seconds)) / 0.22;
    return [
      origin[0] + Math.sin(angle) * distance,
      0.066 + Math.max(0, y + vy * t - 4.905 * t * t),
      origin[2] - Math.cos(angle) * distance,
    ];
  };
  trajectory.firstBounce =
    (rise + Math.sqrt(rise ** 2 + 19.62 * (origin[1] - 0.066))) / 9.81;
  return trajectory;
}
