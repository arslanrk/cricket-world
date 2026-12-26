import { struck } from "./physics.js";

export const radius = 55;
export const centre = -10;
// Ring fielders, deep cover, long on/off and a sweeper.
export const positions = [
  [-8, -17],
  [10, -19],
  [-10, -10],
  [12, -9],
  [-24, -53],
  [24, -53],
  [-41, -33],
  [42, -33],
  [-44, -21],
];
const clamp = (x) => Math.max(0, Math.min(1, x));
const distance = ([x, , z], [a, b]) => Math.hypot(x - a, z - b);
const radial = ([x, , z]) => Math.hypot(x, z - centre);
function reach(t, speed) {
  const ramp = 0.54;
  return speed * (t < ramp ? (t * t) / (2 * ramp) : t - ramp / 2);
}

// Plan once at contact. The render frame rate never affects interceptions.
export function fieldPlay(origin, dir, power, loft = false, launch) {
  const travel = struck(origin, dir, power, loft, launch);
  const angle = dir * 0.91,
    dx = Math.sin(angle),
    dz = -Math.cos(angle);
  const plans = positions.map(([x, z], i) => ({
    x,
    z,
    delay: 0.14 + (i % 4) * 0.042,
    speed: 7.6 + (i % 3) * 0.31,
    gap: Infinity,
  }));
  let crossing = Infinity,
    stop = Infinity,
    collector = -1;
  const dt = 1 / 120;
  for (let n = 1; n <= 7 * 120; n++) {
    const t = n * dt,
      p = travel(t);
    if (radial(p) >= radius) {
      let lo = t - dt,
        hi = t;
      for (let k = 0; k < 16; k++) {
        const mid = (lo + hi) / 2;
        if (radial(travel(mid)) >= radius) hi = mid;
        else lo = mid;
      }
      crossing = hi;
      break;
    }
    for (const [i, r] of plans.entries()) {
      const gap =
        distance(p, positions[i]) - reach(Math.max(0, t - r.delay), r.speed);
      if (gap < r.gap && p[1] < 1.55) {
        r.gap = gap;
        r.at = t;
      }

      const chance =
        loft && t < travel.firstBounce && t > 0.8 && p[1] < 1.73 && p[1] > 0.76;
      if (
        collector < 0 &&
        (chance || (t >= travel.firstBounce && p[1] < 0.55)) &&
        gap < (chance ? 0.61 : 0.89) &&
        t > 0.28
      ) {
        stop = t;
        collector = i;
      }
    }
    if (collector >= 0) break;
  }
  const end = Math.min(stop, crossing);
  if (!Number.isFinite(end)) throw Error("Unresolved field play");
  const target = travel(end);
  const caught = collector >= 0 && stop < travel.firstBounce;
  const runs = caught
    ? "W"
    : collector >= 0
      ? Math.min(power, stop > 1.26 ? 2 : 1)
      : crossing <= travel.firstBounce
        ? 6
        : 4;
  const order = plans
    .map((_, i) => i)
    .sort(
      (i, j) => distance(target, positions[i]) - distance(target, positions[j]),
    );
  for (const [i, r] of plans.entries()) {
    const rank = order.indexOf(i);
    const pick = i === collector;
    // Back-up runners cover the rope while close fielders cut across the line.
    const intercept = pick ? end : rank < 2 ? end : Math.min(r.at ?? end, end);
    const goal = travel(intercept);
    let vx = goal[0] - r.x,
      vz = goal[2] - r.z;
    const length = Math.max(0.001, Math.hypot(vx, vz));
    vx /= length;
    vz /= length;
    r.heading = Math.atan2(vx, vz);
    r.vx = vx;
    r.vz = vz;
    r.pick = pick;
    r.dive = pick && power === 4 && length > 3;
    r.limit = Math.max(
      0,
      Math.min(
        length - (r.dive ? 1.45 : pick ? 0.78 : 1.2),
        pick || rank < 2 ? Infinity : rank < 4 ? 8 : 3.4,
      ),
    );
    if (!pick && rank > 1) r.speed *= rank < 4 ? 0.85 : 0.56;

    r.watch = runs === 6 && rank < 2;
  }
  const returnTime =
    collector < 0 ? 0 : Math.hypot(target[0], target[2] + 20) / 31;
  const recovery = plans[collector]?.dive ? 0.55 : 0;
  const release = end + (caught ? 1.85 : 0.56 + recovery);
  const finish = caught
    ? end + 1.65
    : collector >= 0
      ? release + returnTime + 0.32
      : end + (runs === 6 ? 0.84 : 0.7);
  const capped = (t) => Math.min(t, end);
  function position(t) {
    if (t <= end) return travel(t);
    if (caught) return [...target];
    if (collector < 0) {
      // Keep the ball in the stadium while the camera holds on the rope.
      const extra = runs === 6 ? 0.39 : 0.17;
      return travel(end + extra * (1 - Math.exp(-(t - end) / extra)));
    }
    const f = clamp((t - end - recovery) / 0.56),
      u = clamp((t - release) / Math.max(0.001, returnTime));
    return [
      target[0] * (1 - u),
      target[1] +
        (1.55 - target[1]) * f -
        0.88 * u +
        4.905 * returnTime ** 2 * u * (1 - u),
      target[2] * (1 - u) - 20 * u,
    ];
  }
  function runner(i, t) {
    const r = plans[i],
      brake = clamp((t - end) / 0.3),
      elapsed =
        Math.max(0, capped(t) - r.delay) +
        (r.pick ? 0 : 0.3 * brake * (1 - brake * 0.5));
    const path = Math.min(r.limit, reach(elapsed, r.speed));
    const x = r.x + r.vx * path,
      z = r.z + r.vz * path;
    const pace =
      clamp(elapsed / 0.42) *
      clamp((r.limit - path) / 1.65) *
      clamp(1 - (t - end) / 0.28);
    const turn = clamp(elapsed / 0.25);
    const collect =
      r.pick && !caught
        ? clamp((t - end + 0.26) / 0.24) * clamp((end + 0.37 - t) / 0.28)
        : 0;
    const throwing =
      r.pick && !caught
        ? clamp((t - end - recovery - 0.15) / 0.4) *
          clamp((end + recovery + 0.88 - t) / 0.32)
        : 0;
    const jump =
      r.watch && distance(target, [x, z]) < 4
        ? Math.sin(Math.PI * clamp((t - end + 0.34) / 0.65))
        : 0;
    const overarm =
      r.pick && !caught ? clamp((t - end - recovery - 0.2) / 0.72) : 0;
    return {
      x,
      z,
      pace,
      path,
      turn,
      overarm,
      catching:
        r.pick && caught
          ? clamp((t - end + 0.36) / 0.31) * clamp((end + 0.39 - t) / 0.24)
          : 0,
      cheer: caught ? clamp((t - end - 0.17) / 0.31) : 0,
      heading: r.heading,
      collect,
      throwing,
      jump,
      dive: r.dive
        ? clamp((t - end + 0.31) / 0.29) * clamp((end + 0.69 - t) / 0.52)
        : 0,
      look: runs === 6 ? clamp(t * 3) * clamp(end + 0.2 - t) : 0,
    };
  }
  return {
    runs,
    caught,
    position,
    runner,
    end,
    finish,
    collector,
    release,
    dx,
    dz,
    origin,
    target,
    power,
  };
}
