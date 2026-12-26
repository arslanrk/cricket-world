import { headTracker } from "./eyes.js";
import { track } from "./motion.js";
import { swingTracker } from "./gestures.js";

export function cameraInput(
  video,
  canvas,
  label,
  onFrame,
  onHead = () => {},
  onSetup = () => {},
) {
  let head = headTracker();
  const ctx = canvas.getContext("2d");
  const analyse = swingTracker();
  let worker,
    ready = false,
    pose = null,
    lastSwing = -Infinity,
    latestMotion = -Infinity,
    slowFrames = 0,
    stopped = false,
    busy = false,
    locked = false,
    failed = false;
  let messageUntil = 0;
  const start = performance.now();
  const status = (msg) => {
    if (performance.now() > messageUntil) label.textContent = msg;
  };
  function overlay(points) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!points) return;
    ctx.strokeStyle = "#52ffbb";
    ctx.lineWidth = 4;
    ctx.fillStyle = "white";
    for (const [a, b] of [
      [11, 12],
      [11, 13],
      [12, 14],
      [13, 15],
      [14, 16],
      [11, 23],
      [12, 24],
      [23, 24],
    ]) {
      const p = points[a],
        q = points[b];
      if (p.visibility < 0.42 || q.visibility < 0.42) continue;
      ctx.beginPath();
      ctx.moveTo(p.x * canvas.width, p.y * canvas.height);
      ctx.lineTo(q.x * canvas.width, q.y * canvas.height);
      ctx.stroke();
      for (const joint of [p, q]) {
        ctx.beginPath();
        ctx.arc(
          joint.x * canvas.width,
          joint.y * canvas.height,
          6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  function emit(input, power, stroke) {
    // Camera flow and AI landmarks may report the same swing in either order.
    let refinement = input?.refinement;
    if (stroke) {
      if (stroke.time - lastSwing < 285) {
        if (stroke.time >= lastSwing && stroke.time - lastSwing <= 72)
          refinement = stroke;
        stroke = null;
      } else {
        lastSwing = stroke.time;
        if (stroke.type) {
          label.textContent = stroke.type;
          messageUntil = performance.now() + 750;
        }
      }
    }
    onFrame(input, power, stroke, refinement);
  }
  function fallback(error) {
    if (stopped || failed) return;
    console.warn("Body tracking unavailable", error);
    failed = true;
    onSetup(null, 1, performance.now(), true);
    locked = false;
    pose = null;
    worker?.terminate();
    overlay(null);
    status("Basic motion");
  }
  async function send(time) {
    busy = true;
    try {
      const image = await createImageBitmap(video);
      if (stopped || failed) {
        image.close();
        return;
      }
      worker.postMessage({ image, time }, [image]);
    } catch (error) {
      fallback(error);
    }
  }
  const stop = track(
    video,
    (power, x, y, time, fast) => {
      if (stopped) return;
      if (fast) {
        latestMotion = time;
        emit(fast, power, fast.stroke);
        return;
      }
      if (locked) return;
      status(
        failed || performance.now() - start > 1300
          ? "Basic motion"
          : "Starting pose tracking",
      );
      emit(
        null,
        power,
        power > 0.32
          ? {
              time,
              direction: Math.max(-1, Math.min(1, x / 4)),
              power,
              lift: y,
            }
          : null,
      );
    },
    (time) => {
      if (ready && !busy && !failed) send(time);
      return pose;
    },
  );
  label.textContent = "Starting pose tracking";
  try {
    worker = new Worker(new URL("./pose.worker.js", import.meta.url), {
      type: "module",
    });
    worker.onerror = (e) => fallback(e.message);
    worker.onmessage = ({ data }) => {
      if (stopped || failed) return;
      if (data.error) return fallback(data.error);
      if (data.ready) {
        ready = true;
        return;
      }
      busy = false;
      if (performance.now() - data.time > 180) {
        if (++slowFrames >= 3) fallback("Repeatedly delayed pose results");
        return;
      }
      slowFrames = 0;
      if (
        onSetup(
          data.landmarks,
          video.videoWidth / video.videoHeight,
          data.time,
          false,
        )
      )
        head = headTracker();
      onHead(head(data.landmarks, video.videoWidth / video.videoHeight));
      pose = analyse(
        data.landmarks,
        data.time,
        video.videoWidth / video.videoHeight,
      );
      overlay(data.landmarks);
      if (!pose) {
        if (locked) {
          status("Show both hands");
          onFrame(null, 0, null);
        }
        return;
      }
      locked = true;
      status(pose.together ? "Pose tracking" : "Hands together");
      if (data.time >= latestMotion) emit(pose, pose.power, pose.stroke);
      else if (
        pose.stroke &&
        latestMotion - data.time < 100 &&
        pose.stroke.time - lastSwing >= 285
      ) {
        // A partial optical-flow estimate must not silence a confirmed swing.
        lastSwing = pose.stroke.time;
        onFrame(undefined, pose.power, pose.stroke);
      }
    };
    worker.postMessage({
      url: new URL(import.meta.env.BASE_URL + "pose.task", location.href).href,
    });
  } catch (error) {
    fallback(error);
  }
  return () => {
    stopped = true;
    stop();
    worker?.terminate();
    overlay(null);
  };
}
