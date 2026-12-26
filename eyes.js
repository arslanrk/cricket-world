import * as T from "three";
const { clamp, smoothstep, damp } = T.MathUtils;

// Use nose displacement for leaning and the nose-to-ear ratio for turning.
// Calibrate to the player's neutral stance each time the camera is opened.
export function headTracker() {
  let neutral;
  return (points, aspect) => {
    const nose = points?.[0],
      a = points?.[7],
      b = points?.[8];
    if (![nose, a, b].every((p) => p?.visibility > 0.48)) return null;
    const width = Math.abs(a.x - b.x) * aspect;
    if (width < 0.04) return null;
    const frame = {
      x: nose.x * aspect,
      y: nose.y,
      width,
      yaw: (((a.x + b.x) * 0.5 - nose.x) * aspect) / width,
      tilt: (b.y - a.y) / width,
    };
    neutral ??= frame;
    const limit = (n, max) => clamp(n, -max, max);
    return {
      x: limit(((neutral.x - frame.x) / neutral.width) * 0.17, 0.27),
      y: limit(((neutral.y - frame.y) / neutral.width) * 0.17, 0.25),
      z: limit((neutral.width / width - 1) * 0.55, 0.14),
      yaw: limit((frame.yaw - neutral.yaw) * 1.6, 0.83),
      roll: limit((frame.tilt - neutral.tilt) * 0.45, 0.095),
    };
  };
}

export function eyes(camera) {
  const head = new T.Vector3(),
    target = new T.Vector3();
  let yaw = 0,
    roll = 0,
    lastTime,
    look = 0,
    nod = 0,
    trackYaw = 0,
    trackPitch = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (time, phase, ball, shot, view) => {
    const dt = clamp(time - (lastTime ?? time - 0.016), 0, 0.1);
    lastTime = time;
    const h = view.head;
    target.set(h?.x ?? 0, h?.y ?? 0, h?.z ?? 0);
    head.lerp(target, 1 - Math.exp(-dt * 15));
    yaw = damp(yaw, h?.yaw ?? 0, 12, dt);
    roll = damp(roll, h?.roll ?? 0, 11, dt);
    look = damp(look, view.lookX, view.drag ? 26 : 9, dt);
    nod = damp(nod, view.lookY, view.drag ? 26 : 9, dt);
    const playing = phase > -9;
    const approach = playing ? smoothstep(phase, -1.1, -0.06) : 0;
    const elapsed = shot ? phase - shot.t : 0;
    const forward = approach * (shot ? 1 - smoothstep(elapsed, 0, 0.58) : 1);
    const breath = reduced ? 0 : 0.009 * Math.sin(time * 2.2);
    const a = camera.aspect;
    const activeLean = 1 - 0.42 * forward;
    camera.position.set(
      -0.19 + head.x * activeLean,
      -0.065 * forward + 1.56 + head.y + breath,
      -0.105 + head.z - 0.052 * forward,
    );
    // Trace the incoming ball down to the crease, then turn in place to
    // watch it cross the rope. Never move the viewer across the ground.
    const pitch = -0.155 - 0.04 * forward;
    const bearing = -0.01 - yaw * (shot ? 0.28 : 1 - 0.84 * forward) + look;
    let aimYaw = 0,
      aimPitch = 0;
    if (shot && ball) {
      const x = ball[0] - camera.position.x,
        z = camera.position.z - ball[2];
      const pan = smoothstep(elapsed, 0, a < 0.9 ? 0.125 : 0.21);
      aimYaw = -Math.atan2(x, Math.max(0.1, z)) * pan;
      aimPitch =
        pan *
        (Math.atan2(ball[1] - camera.position.y, Math.hypot(x, z)) * 0.82 -
          pitch);
    }
    trackYaw = damp(trackYaw, aimYaw, shot ? 22 : 7, dt);
    trackPitch = damp(trackPitch, aimPitch, shot ? 16 : 7, dt);
    const down = shot
      ? 1 - smoothstep(elapsed, 0, 0.32)
      : phase < 0
        ? 0
        : 1 - smoothstep(phase - view.impact, 0, 0.45);
    const drop = playing
      ? 0.54 * smoothstep(phase / view.duration, 0.59, 1.16) * down
      : 0;
    camera.rotation.set(
      clamp(pitch - drop + nod + trackPitch, -1.47, 0.94),
      bearing + trackYaw,
      roll * (reduced ? 0 : 1),
      "YXZ",
    );
    const fov = a < 0.9 ? 77 : 68;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    return { look: Math.abs(look) + Math.abs(nod), drop };
  };
}
