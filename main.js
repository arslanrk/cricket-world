import { setupGuide } from "./setup.js";
import { stands } from "./ambience.js";
import { resolveSwing, refineSwing, timingLabel, launchVelocity } from "./batting.js";
import { fieldPlay } from "./fielding";
import { bowl } from "./physics";
import "./style.css";
import { stadium } from "./stadium";
import { cameraInput } from "./camera";
let stance = null;
const view = { immersive: true, head: null, lookX: 0, lookY: 0, drag: false };
function switchView() {
  view.immersive = !view.immersive;
  listen();
  document.body.classList.toggle("pov", view.immersive);
  $("#view").textContent = view.immersive ? "Batter" : "Broadcast";
  $("#view").setAttribute("aria-pressed", String(view.immersive));
}

const $ = (s) => document.querySelector(s);
$("#view").onclick = switchView;

view.angle = Number($("#angle").value) / 100;
$("#angle").oninput = (e) => (view.angle = Number(e.target.value) / 100);
function showPower(percent) {
  const meter = $("#power");
  const value = String(Math.round(Math.max(0, Math.min(100, percent))));
  if (meter.getAttribute("aria-valuenow") === value) return;
  meter.style.setProperty("--strength", value + "%");
  meter.setAttribute("aria-valuenow", value);
  $("#power output").textContent = value + "%";
}
const icons = {
  enable: "M3 5h12v14H3z M15 10l6-4v12l-6-4",
  keys: "M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15.5h8",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.84q-1 .5-1 2M12 17h.01",
  full: "M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5",
  sound: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
  pause: "M8 5v14m8-14v14",
};
const icon = (name) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[name] +
  '"/></svg>';
for (const name of ["help", "sound", "full", "pause"])
  $("#" + name).innerHTML = icon(name);
let crowd;
function listen() {
  if (audio && mode === "play" && view.immersive && !muted)
    crowd ??= stands(audio);
  crowd?.listen(mode === "play" && view.immersive && !muted);
}
let audio,
  muted = false;
function tone(freq, duration = 0.11) {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.frequency.value = freq;
  osc.frequency.exponentialRampToValueAtTime(
    freq * 0.42,
    audio.currentTime + duration,
  );
  gain.gain.value = 0.17;
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}
$("#sound").onclick = () => {
  muted = !muted;
  $("#sound").innerHTML = icon(muted ? "mute" : "sound");
  $("#sound").ariaLabel = muted ? "Enable sound" : "Mute sound";
  tone(500);
  listen();
};
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled) $("#full").hidden = true;
const video = $("video"),
  dialog = $("dialog"),
  live = $("#live"),
  prompt = $("#prompt");
let stream,
  stopTrack,
  request = 0,
  mode = "idle",
  total = 0,
  wickets = 0,
  history = [];
let path,
  bounced = false,
  start = 0,
  duration = 1,
  line = 0,
  swingTime = -10,
  motionStroke = null,
  aim = 0,
  shot = null,
  done = false;
const clock = () => performance.now() / 1000;
function score() {
  $("#runs").innerHTML = total + "<span>/</span>" + wickets;
  const n = history.length;
  $("#overs").textContent = Math.floor(n / 6) + "." + (n % 6);
  $("#balls").innerHTML = Array.from({ length: 6 }, (_, i) => {
    const v = history[i + (n > 6 || (n === 6 && !done) ? 6 : 0)];
    return (
      '<em class="' +
      (v === "W" ? "out" : v ? "hit" : "") +
      '">' +
      (v ?? "") +
      "</em>"
    );
  }).join("");
}
function panel(title, msg, a, b) {
  listen();
  document.body.classList.remove("playing");
  prompt.hidden = false;
  live.hidden = true;
  $("h1").textContent = title;
  $("#prompt p").textContent = msg;
  $("#enable").innerHTML = icon("enable") + a;
  $("#keys").innerHTML = icon("keys") + b;
}
function release() {
  document.body.classList.remove("calibrating");
  request++;
  stopTrack?.();
  stopTrack = null;
  stance = null;
  view.head = null;

  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  $("aside").hidden = true;
  $("#cam").classList.remove("on");
  $("#cam span").textContent = "Camera off";
}
function pause() {
  if (mode !== "play" && mode !== "waiting") return;
  if (shot?.started && !done) announce(shot.runs);
  if (history.length >= 12 || wickets >= 3) {
    finish();
    return;
  }
  mode = "paused";
  release();
  panel(
    "Game paused",
    "Resume to face the next ball.",
    "Use camera",
    "Use keyboard",
  );
}
$("#pause").onclick = pause;
$("#help").onclick = () => {
  pause();
  dialog.showModal();
};
$("#close").onclick = () => dialog.close();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
let grade;
function showTiming(value) {
  const el = $("#timing");
  el.dataset.grade = value;
  el.textContent = value;
}
function next(delay) {
  showPower(0);
  start = clock() + delay;
  path = bowl(history.length ? path?.name : null);
  duration = path.duration;
  const [x, y] = path.position(duration);
  line = x;
  view.contactHeight = y;
  grade = timingLabel(null);
  showTiming("");
  bounced = false;
  done = false;
  shot = null;
  swingTime = -10;
  motionStroke = null;
  score();
}
function play() {
  if (mode === "end") {
    history = [];
    total = wickets = 0;
  }
  document.body.classList.remove("calibrating");
  mode = "play";
  document.body.classList.add("playing");
  prompt.hidden = true;
  live.hidden = false;
  tone(740);
  listen();
  next(stream ? 3.8 : 2.5);
}
function finish() {
  mode = "end";
  release();
  panel(
    wickets === 3 ? "All out!" : "Innings complete",
    total +
      " runs from " +
      history.length +
      " balls with " +
      wickets +
      " wickets lost.",
    "Play with camera",
    "Play with keyboard",
  );
}
function keyboard() {
  release();
  play();
}
$("#keys").onclick = keyboard;
$("#cancelSetup").onclick = pause;
$("#skip").onclick = () => {
  if (mode === "waiting" && stream) play();
};
async function camera() {
  if (mode === "play" || mode === "waiting") {
    pause();
    return;
  }
  if (mode === "end") {
    history = [];
    total = wickets = 0;
    done = false;
    score();
  }
  mode = "waiting";
  const token = ++request;
  panel(
    "Camera setup",
    "Allow camera access, then step back so both hands are visible.",
    "Cancel",
    "Use keyboard",
  );
  try {
    const feed = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 60 },
      },
      audio: false,
    });
    if (token !== request) {
      feed.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = feed;
    video.srcObject = feed;
    await video.play();
    if (token !== request) return;
    stream.getVideoTracks()[0].onended = pause;
    $("aside").hidden = false;
    $("#cam").classList.add("on");
    $("#cam span").textContent = "Camera on";

    const guide = setupGuide();
    const area = $("aside");
    area.classList.remove("aligned");
    area.style.setProperty("--ratio", video.videoWidth / video.videoHeight);
    $("#cue").textContent = "Starting body tracking…";
    $(".hold div").style.width = "0%";
    document.body.classList.add("calibrating");
    stopTrack = cameraInput(
      video,
      $("#skeleton"),
      $("aside small"),
      (pose, power, stroke, refinement) => {
        if (mode !== "play") return;
        if (pose !== undefined) stance = pose;
        if (!shot && !done && clock() - swingTime > 0.45)
          showPower(power * 100);

        $("#meter").style.width = power * 100 + "%";
        if (stroke) {
          swing(stroke.direction, stroke.power, stroke.lift, stroke);
        } else if (
          refinement &&
          motionStroke &&
          !done &&
          !shot?.started &&
          clock() - swingTime < 0.072
        ) {
          const next = refineSwing(motionStroke, refinement);
          if (next !== motionStroke)
            swing(next.direction, next.power, next.lift, next, true);
        }
      },
      (h) => {
        if (mode === "play") view.head = h;
      },
      (points, ratio, time, failed) => {
        if (mode !== "waiting") return;
        const state = guide(points, ratio, time, failed);
        area.classList.toggle("aligned", state.good);
        $("#cue").textContent = state.cue;
        $(".hold div").style.width = state.progress * 100 + "%";
        if (state.progress === 1) {
          play();
          return true;
        }
      },
    );
  } catch (e) {
    if (token !== request) return;
    release();
    mode = "paused";
    panel(
      "Camera unavailable",
      !navigator.mediaDevices
        ? "Open on HTTPS or localhost to use the camera."
        : e.name === "NotAllowedError"
          ? "Allow camera access in your browser and try again."
          : "Check that your camera is connected and available.",
      "Try again",
      "Use keyboard",
    );
  }
}
$("#enable").onclick = camera;
$("#cam").onclick = () => {
  if (mode === "play" && !stream) {
    pause();
    if (mode === "end") return;
  }
  camera();
};
panel(
  "Ready to bat?",
  $("#prompt p").textContent,
  "Enable camera",
  "Play with keyboard",
);
score();

function impactSound(value) {
  if (!audio || muted) return;
  const rate = audio.sampleRate;
  const buf = audio.createBuffer(1, rate * 0.36, rate);
  const samples = buf.getChannelData(0);
  const strikes = value === "W" ? [0, 0.044, 0.115] : [0];
  for (const offset of strikes) {
    const pitch =
      (value === "W" ? 810 : value === 0 ? 123 : 482) * (1 + offset * 3);
    for (let i = Math.floor(offset * rate); i < samples.length; i++) {
      const t = i / rate - offset,
        p = 2 * Math.PI * pitch * t;
      const noise = (Math.random() - 0.5) * Math.exp(-t * 125);
      const wood =
        (Math.sin(p) + 0.62 * Math.sin(2.48 * p) + 0.26 * Math.sin(4.2 * p)) *
        Math.exp(-t * 38);
      samples[i] += (wood * 0.33 + noise) * (value === 0 ? 0.4 : 0.85);
    }
  }
  const source = audio.createBufferSource();
  source.buffer = buf;
  const stereo = audio.createStereoPanner();
  stereo.pan.value = view.immersive
    ? value === 0
      ? line
      : value === "W"
        ? -0.26
        : 0.18 + aim * 0.5
    : 0;
  source.connect(stereo).connect(audio.destination);
  source.start();
}
function result(v, txt) {
  done = true;
  history.push(v);
  if (v === "W") wickets++;
  else total += v;
  score();
  $("b").textContent = txt;
  if (v === "W") impactSound(v);
  if (!muted && view.immersive && (v === "W" || v >= 4)) crowd?.react(v);
}
function swing(dir, power = 1, lift = 1, stroke = null, refining = false) {
  const now = clock(),
    t = now - start;
  if (mode !== "play" || done || t >= path.impact) return;
  if (!refining) {
    if (shot || now - swingTime < (stroke ? 0.26 : 0.32)) return;
    swingTime = now;
  } else if (shot && t > shot.t) return;
  motionStroke = stroke;
  aim = dir;
  const delay = stroke?.time
    ? Math.max(0, Math.min(0.16, swingTime - stroke.time / 1000))
    : 0;
  const onset = swingTime - start;
  const delta = onset - duration - (stroke ? 0.028 + delay : 0);
  const hit = resolveSwing(dir, power, lift, delta, !!stroke);
  if (!hit && shot) return;
  grade = timingLabel(delta, !!stroke && Math.abs(dir) >= 0.27);
  showPower(hit?.strength ?? 0);
  if (!hit) return;
  const contact =
    shot?.t ??
    Math.min(
      Math.max(t, onset + (stroke ? Math.max(0.016, 0.04 - delay) : 0.095)),
      path.impact - 0.001,
    );
  const label = hit.side
    ? (dir < 0 ? "← " : "") +
      (stroke.type ?? "Side shot") +
      (dir > 0 ? " →" : "")
    : stroke?.type;
  const origin = path.position(contact);
  const launch = launchVelocity(hit, path.pace, origin[1], lift);
  view.contactHeight = origin[1];
  shot = {
    type: label,
    t: contact,
    windup: Math.max(0.001, contact - onset),
    ...fieldPlay(origin, hit.direction, hit.value, hit.loft, launch),
  };
}
function announce(value) {
  if (value === "W") return result("W", "Caught!");
  result(
    value,
    value === 6
      ? "SIX!  +6"
      : value === 4
        ? "FOUR!  +4"
        : "+" + value + (value === 1 ? " run" : " runs"),
  );
}
window.addEventListener("keydown", (e) => {
  if (dialog.open || e.repeat) return;
  if (e.code === "KeyV") {
    switchView();
    return;
  }
  if (e.key === "Escape") {
    pause();
    return;
  }
  if (["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    if (
      document.activeElement.tagName === "BUTTON" &&
      e.code === "Space" &&
      mode !== "play"
    )
      return;
    e.preventDefault();
    if (mode === "play")
      swing(e.code === "Space" ? 0 : e.code === "ArrowLeft" ? -1 : 1);
    else keyboard();
  }
});

const field = $("#field");
let down = 0,
  topY = 0,
  pointer = null;
field.oncontextmenu = (e) => e.preventDefault();
field.onpointerdown = (e) => {
  if (pointer !== null) return;
  pointer = e.pointerId;
  field.setPointerCapture(pointer);
  down = e.clientX;
  topY = e.clientY;
  view.drag =
    view.immersive && (mode !== "play" || e.button === 2 || e.shiftKey);
};
field.onpointermove = (e) => {
  if (pointer !== e.pointerId || !view.drag) return;
  view.lookX = ((e.clientX - down) / innerWidth) * 5;
  view.lookY = Math.max(
    -1.34,
    Math.min(0.87, ((e.clientY - topY) / innerHeight) * 2.4),
  );
};
function releaseLook() {
  view.drag = false;
  view.lookX = view.lookY = 0;
  pointer = null;
}
field.onpointercancel = field.onlostpointercapture = releaseLook;
field.onpointerup = (e) => {
  if (pointer !== e.pointerId) return;
  if (!view.drag && mode === "play" && e.button === 0)
    swing(Math.max(-1, Math.min(1, (e.clientX - down) / 70)));
  releaseLook();
};
const draw = stadium($("#field"));
function frame() {
  const now = clock(),
    t = now - start,
    active = mode === "play";
  let pos = null;
  if (active) {
    if (!done) {
      $("b").textContent =
        t < -1.1
          ? stream
            ? "Keep hands visible"
            : "Space or tap to swing"
          : t < duration - 0.13
            ? path.name + " · Get ready"
            : "Swing!";

      if (shot && t >= shot.t) {
        if (!shot.started) {
          shot.started = true;
          showTiming(grade);
          impactSound(shot.power);
        }
        const elapsed = t - shot.t;
        if (elapsed >= shot.end) announce(shot.runs);
        else {
          const [x, , z] = shot.position(elapsed);
          const metres = Math.round(
            Math.hypot(x - shot.origin[0], z - shot.origin[2]),
          );
          $("b").textContent =
            (shot.type ??
              (shot.power === 6
                ? "In the air"
                : shot.power === 4
                  ? "Racing away"
                  : "In play")) +
            "  ·  " +
            metres +
            " m";
        }
      } else if (!shot && t >= path.impact) {
        showTiming(grade);
        if (path.hitsStumps) result("W", "Bowled!");
        else result(0, "Over the stumps · Dot ball");
      }
    }
    if (shot?.started) {
      pos = shot.position(t - shot.t);
      if (shot.collector >= 0 && t - shot.t >= shot.release && !shot.thrown) {
        shot.thrown = true;
        $("b").textContent =
          (shot.power === 4 ? "Boundary saved" : "Return throw") +
          "  ·  +" +
          shot.runs;
      }
    } else if (t >= 0) {
      if (path.hasBounced(t) && !bounced) {
        bounced = true;
        impactSound(0);
      }
      if (t < path.impact) pos = path.position(t);
      else {
        const d = t - path.impact;
        const [x, y] = path.position(path.impact);
        pos = [
          x + 1.7 * d,
          Math.max(0.066, y + 0.65 * d - 4.905 * d * d),
          (path.hitsStumps ? -2.8 : 8) * d,
        ];
      }
    }
    if (done && t > (shot ? shot.t + shot.finish : duration + 1.85)) {
      if (history.length >= 12 || wickets >= 3) finish();
      else next(1.5);
      requestAnimationFrame(frame);
      return;
    }
  }
  const age = now - swingTime;
  const f =
    active && shot
      ? age < shot.windup
        ? (age * 0.095) / shot.windup
        : age - shot.windup + 0.095
      : stream
        ? Math.min(age * 2.4, age + 0.056)
        : age;
  view.duration = duration;
  view.impact = path?.impact ?? 0;
  draw(
    now,
    active ? t : -10,
    pos,
    active ? f : 0,
    aim,
    line,
    active && !done && t >= duration - 0.13,
    done,
    active && done && !shot && path.hitsStumps,
    path?.impact ?? 0,
    active && shot?.started && t >= shot.t ? shot : null,
    stance,
    path?.spin,
    view,
  );
  requestAnimationFrame(frame);
}
frame();
