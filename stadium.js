import { eyes } from "./eyes.js";
import { cricketer } from "./players";
import { positions } from "./fielding";
import { broadcast } from "./broadcast";
import * as T from "three";
const rand = Math.random,
  pi = Math.PI;
function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import arenaUrl from "./arena.png";
import wicketUrl from "./wicket.png";
const loader = new T.TextureLoader();
function photo(url) {
  const map = loader.load(url);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function stadium(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.025, 160);
  camera.position.set(0.54, 1.64, 3.35);
  camera.rotation.order = "YXZ";
  camera.rotation.set(-0.16, 0.024, 0);

  const sky = photo(arenaUrl);
  scene.background = sky;
  const follow = broadcast(scene, sky);
  const updateEyes = eyes(camera);
  scene.add(camera, new T.HemisphereLight(0xe1f1ff, 0xffdb98, 1.7));
  const sun = new T.DirectionalLight(0xffedc9, 3.05);
  sun.position.set(-16, 14, -18);
  sun.target.position.z = -10;
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(
    innerWidth < 700 ? 1024 : 2048,
    innerWidth < 700 ? 1024 : 2048,
  );
  Object.assign(sun.shadow.camera, {
    left: -15,
    right: 15,
    top: 10,
    bottom: -10,
    near: 1,
    far: 50,
  });
  sun.shadow.normalBias = 0.009;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 1.6;
  function mesh(parent, geometry, color, x, y, z, lit = true) {
    const props = color.isTexture ? { map: color } : { color };
    const obj = new T.Mesh(
      geometry,
      lit ? new T.MeshStandardMaterial(props) : new T.MeshBasicMaterial(props),
    );
    obj.position.set(x, y, z);
    obj.castShadow = lit;
    parent.add(obj);
    return obj;
  }
  const box = (p, x, y, z, w, h, d, color) =>
    mesh(p, new T.BoxGeometry(w, h, d), color, x, y, z);
  const rod = (p, x, y, z, r, h, color) =>
    mesh(p, new T.CylinderGeometry(r, r, h, 20), color, x, y, z);
  function group(parent, x, y, z) {
    const o = new T.Group();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function ground(t, w, h, y, z, x = 0) {
    const o = mesh(scene, new T.PlaneGeometry(w, h), t, x, y, z, false);
    o.rotation.x = -pi / 2;
    return o;
  }
  const grass = texture(1024, 1024, (c, w, h) => {
    c.fillStyle = "#8aaf39";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#729934";
    c.fillRect(0, 0, w / 2, h);
    for (let i = 0; i < 350000; i++) {
      c.fillStyle = rand() > 0.5 ? "#dcee893e" : "#24391a70";
      c.fillRect(rand() * w, rand() * h, 1.5, 3);
    }
  });
  grass.wrapS = grass.wrapT = T.RepeatWrapping;
  grass.repeat.set(17, 10);
  grass.offset.x = 0.25;

  const lawn = ground(grass, 160, 88, 0, -30);
  // Break up the mowing stripes with broad bands of light and fine turf.
  lawn.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
   #include <map_fragment>
   vec3 grain=texture2D(map,vMapUv.yx*vec2(3.7,5.2)).rgb;
   float band=smoothstep(.45,.55,fract(vMapUv.y))*.075;
   diffuseColor.rgb*=.72+grain.g*.55+band+.12*sin(vMapUv.x*1.3);
  `,
    );
  };
  const dirt = photo(wicketUrl);
  dirt.wrapT = T.MirroredRepeatWrapping;
  dirt.repeat.y = 2;
  ground(dirt, 3.15, 22.8, 0.002, -10);
  const catcher = new T.Mesh(
    new T.PlaneGeometry(42, 36),
    new T.ShadowMaterial({ opacity: 0.43, color: 0x10172b }),
  );
  catcher.rotation.x = -pi / 2;
  catcher.position.set(0, 0.007, -10);
  catcher.receiveShadow = true;
  scene.add(catcher);
  const bails = [];
  for (let s of [-1, 1]) {
    let z = s === 1 ? 0 : -20.12;
    ground("#fff9ed", 2.7, 0.048, 0.005, z);
    ground("#fff9ed", 4.2, 0.055, 0.006, z - s * 1.22);
    for (let side of [-1, 1])
      ground("#fff9ed", 0.047, 2.08, 0.005, z - s * 0.18, side * 1.32);
    for (let i = -1; i <= 1; i++) {
      rod(scene, i * 0.096, 0.36, z, 0.022, 0.72, 0xe6b46b);
      for (let y of [0.16, 0.54, 0.67])
        rod(scene, i * 0.096, y, z, 0.0225, 0.03, 0x163853);
    }
    for (let x of [-0.048, 0.048]) {
      const bail = rod(scene, x, 0.736, z, 0.014, 0.106, 0xf7cd83);
      bail.rotation.z = pi / 2;
      if (!z) bails.push(bail);
    }
  }
  const shade = texture(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#02120caa");
    g.addColorStop(1, "#02120c00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function shadow(x, z, size) {
    const o = ground(shade, size, size * 0.48, 0.009, z, x);
    o.material.transparent = true;
    return o;
  }

  const hands = [];
  const grip = new T.Vector3();
  function player(x, z, bowling = false) {
    const { p, hips, body, head, limbs } = cricketer(
      athletes,
      x,
      z,
      athletes.children.length,
    );
    if (!bowling) hands.push(limbs[0].palm);
    const base = shadow(x, z, 1.17);
    p.rotation.y = Math.atan2(-x, -z);

    const home = Math.atan2(-x, -z);
    return (time, t, pos, r, spin, celebration) => {
      const cheer = r?.cheer ?? celebration;
      const catching = r?.catching ?? 0;
      const collect = r?.collect ?? 0;
      const throwing = r?.throwing ?? 0;
      const jump = r?.jump ?? 0;
      const dive = r?.dive ?? 0;
      hips.rotation.x = 1.31 * dive;
      const turn = (a, b, k) =>
        a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
      p.rotation.y = home;
      p.position.x = x;
      p.position.z = z;
      if (r) {
        p.position.set(r.x, 0, r.z);
        p.rotation.y = turn(home, r.heading, r.turn);
        const watch = Math.atan2(pos[0] - r.x, pos[2] - r.z);
        p.rotation.y = turn(
          p.rotation.y,
          watch,
          (1 - r.pace) * r.turn * (1 - collect) * (1 - throwing),
        );
        p.rotation.y = turn(
          p.rotation.y,
          Math.atan2(-r.x, -20 - r.z),
          throwing,
        );
      } else if (!bowling && t > -0.95) {
        const step =
          T.MathUtils.smoothstep(t, -0.95, -0.09) *
          (1 - T.MathUtils.smoothstep(t, 0.05, 0.88));
        p.position.x += Math.sin(home) * 0.56 * step;
        p.position.z += Math.cos(home) * 0.56 * step;
      }

      const run = bowling && t > -1.24 && t < 0.65;
      const walking = !bowling && !r && t > -0.95 && t < 0.88;
      const gait = r
        ? r.path * 2.14
        : walking
          ? (t + 0.95) * 7
          : (t + 0.07) * (spin ? 8 : 11);
      const stride = Math.sin(gait);
      const pace = r
        ? r.pace
        : walking
          ? 0.31 * Math.abs(Math.sin(((t + 0.95) * Math.PI) / 0.915))
          : run
            ? Math.min(
                1,
                (t + 1.24) * 6,
                Math.max(0, -t * 4),
                Math.max(0, 0.65 - t) * 4,
              )
            : 0;
      const load = bowling
        ? T.MathUtils.smoothstep(t, -0.38, -0.03) *
          (1 - T.MathUtils.smoothstep(t, 0.07, 0.66))
        : 0;
      const after = bowling
        ? T.MathUtils.smoothstep(t, 0, 0.28) *
          (1 - T.MathUtils.smoothstep(t, 0.3, 0.75))
        : 0;

      const ready = bowling
        ? 0
        : r?.turn > 0
          ? 0.85 * (1 - r.turn) + 0.42 * collect
          : 0.35 + 0.55 * T.MathUtils.smoothstep(t, -0.7, 0.05);
      if (bowling)
        p.position.z =
          z +
          (spin ? 2.48 : 0) +
          Math.min(1.24, Math.max(0, t + 1.24)) * (spin ? 2.2 : 4.2) +
          1.38 * (1 - Math.exp(-Math.max(0, t) * 3));
      base.position.set(p.position.x, 0.01, p.position.z);
      hips.position.y =
        0.94 -
        0.37 * collect -
        0.17 * dive +
        0.52 * jump +
        0.05 * Math.abs(stride) * pace -
        ready * 0.12 -
        load * 0.035 +
        0.005 * Math.sin(time * 3 + x);
      body.rotation.set(
        0.32 * pace +
          0.72 * collect +
          0.25 * dive -
          0.23 * throwing +
          0.51 * after +
          0.34 * ready,
        0.23 * stride * pace + (spin ? 0.72 : 0.38) * load,
        -0.16 * load,
      );
      head.rotation.x =
        -body.rotation.x * 0.8 - 0.62 * (r?.look ?? 0) + 0.6 * collect;
      for (const { arm, elbow, leg, knee, s } of limbs) {
        const cycle = stride * s * pace;
        leg.rotation.set(
          cycle * 0.79 -
            0.35 * ready +
            s * (load * 0.44 - after * 0.32) +
            s * 0.38 * collect -
            0.88 * collect,
          0,
          s * (0.1 + 0.32 * ready),
        );
        knee.rotation.x =
          0.06 +
          0.56 * ready +
          1.65 * collect +
          Math.max(0, -s * Math.cos(gait)) * pace * 1.24 +
          Math.max(0, -s) * after;
        arm.rotation.set(
          -cycle * 0.92 + 0.35 * pace + 0.15 * ready,
          0,
          s * (0.13 + 0.22 * ready),
        );
        elbow.rotation.x = -0.21 - 0.95 * pace - 0.51 * ready;
        if (r) {
          arm.rotation.x -= 1.14 * collect + 2.89 * jump;
          arm.rotation.z += s * (0.19 * jump - 0.29 * collect);
          elbow.rotation.x += 0.17 * collect;
          if (s === -1) arm.rotation.x += r.overarm * 2 * pi;
          else arm.rotation.x -= throwing * 1.04;
        }
        arm.rotation.x -= catching * 1.6;
        arm.rotation.z +=
          s *
          (cheer * (2.48 + 0.18 * Math.sin(time * 10 + x)) - 0.39 * catching);
        if (bowling && s === -1 && t > -0.41 && t < 0.7) {
          const reach = T.MathUtils.smoothstep(t, -0.41, 0);
          arm.rotation.x =
            pi * reach +
            2.94 * T.MathUtils.smoothstep(t, 0, 0.32) +
            0.21 * T.MathUtils.smoothstep(t, 0.32, 0.7);
          elbow.rotation.x = -0.15 * (1 - reach);
          if (spin) arm.rotation.z -= 0.39 * load;
        } else if (bowling) arm.rotation.x -= 1.95 * load;
      }

      if (dive) {
        // Extend the leading hand, slide on the chest and pull a knee under to recover.
        const blend = (a, b) => T.MathUtils.lerp(a, b, dive);
        body.rotation.x = blend(body.rotation.x, 0.018);
        head.rotation.x = blend(head.rotation.x, -0.92);
        for (const { s, arm, elbow, knee, leg } of limbs) {
          leg.rotation.x = blend(leg.rotation.x, 0.22 + s * 0.08);
          knee.rotation.x = blend(knee.rotation.x, 0.49 + s * 0.29);
          arm.rotation.x = blend(arm.rotation.x, s < 0 ? -2.46 : -1.98);
          arm.rotation.z = blend(arm.rotation.z, s * 0.17);
          elbow.rotation.x = blend(elbow.rotation.x, s < 0 ? -0.095 : -1.27);
        }
      }
      if (r) {
        // Anchor the supporting foot during the crouch, plant and throw.
        let low = Infinity;
        for (const { knee } of limbs) {
          knee.updateWorldMatrix(true, false);
          const m = knee.matrixWorld.elements;
          low = Math.min(low, m[13] - 0.46 * m[5] + 0.065 * m[9] - 0.03);
        }
        hips.position.y = T.MathUtils.lerp(
          hips.position.y + 0.52 * jump - low + 0.045 * pace * Math.abs(stride),
          0.192,
          dive,
        );
      }
    };
  }
  const athletes = new T.Group();
  scene.add(athletes);
  const players = [
    player(0.66, -25.21, true),
    ...positions.map(([x, z]) => player(x, z)),
  ];

  const ball = mesh(
    scene,
    new T.SphereGeometry(0.066, 32, 24),
    0xd61022,
    0,
    0,
    0,
  );
  for (let i of [-1, 1])
    mesh(
      ball,
      new T.TorusGeometry(0.066, 0.0017, 6, 40),
      0xffd9b5,
      0,
      0,
      i * 0.004,
    );
  ball.material.emissive.setHex(0x51000a);
  const spot = shadow(0, 0, 0.25);
  ball.material.roughness = 0.38;
  ball.castShadow = false;
  const ring = mesh(
    scene,
    new T.RingGeometry(0.26, 0.29, 48),
    0x37ffbd,
    0,
    0.014,
    -1.4,
    false,
  );
  ring.rotation.x = -pi / 2;
  const bat = group(camera, 0.41, -0.57, -0.84);
  const wood = texture(256, 1024, (c, w, h) => {
    c.fillStyle = "#f5ce91";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 450; i++) {
      c.fillStyle = rand() > 0.5 ? "#99541319" : "#fffcda30";
      c.fillRect(rand() * w, rand() * h, rand() * 3, rand() * h);
    }

    const sheen = c.createLinearGradient(0, 0, 256, 0);
    sheen.addColorStop(0, "#7c431966");
    sheen.addColorStop(0.44, "#fff4cc44");
    sheen.addColorStop(1, "#9c592333");
    c.fillStyle = sheen;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) {
      c.fillStyle = "#94512531";
      c.fillRect(i * 11, 0, 1.5, h);
    }
    // Wrap the decal around the raised spine of the blade.
    function stripe(y, b, color) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(12, y);
      c.lineTo(128, y + 55);
      c.lineTo(244, y);
      c.lineTo(244, y + b);
      c.lineTo(128, y + 55 + b);
      c.lineTo(12, y + b);
      c.fill();
    }
    stripe(331, 555, "#07182c");
    stripe(298, 22, "#102439");
    stripe(332, 29, "#28edac");
    stripe(371, 7, "#ffffff");
    stripe(876, 19, "#2ceab2");
    stripe(905, 6, "#06182c");
    c.fillStyle = "#f6f3e6";
    c.textAlign = "center";
    c.font = "bold 21px Arial";
    c.fillText("PRO   /   01", 128, 845);
    c.font = "bold 17px Arial";
    c.fillStyle = "#64351e";
    c.fillText("ENGLISH WILLOW", 128, 232);
    c.translate(128, 617);
    c.rotate(-pi / 2);
    c.fillStyle = "white";
    c.font = "italic 900 91px Arial";
    c.fillText("CREASE", 0, 31, 362);
  });
  const geometry = new RoundedBoxGeometry(0.119, 0.636, 0.046, 8, 0.014);
  const v = geometry.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    const shoulder = T.MathUtils.smoothstep(-y, 0.263, 0.318);
    const edge = Math.abs(x) / 0.0595;
    const crown =
      0.018 * (1 - edge) * (1 - T.MathUtils.smoothstep(y, 0.18, 0.32));
    v.setXYZ(
      i,
      x * (1 - shoulder * 0.61),
      y - 0.008 * edge * edge * T.MathUtils.smoothstep(y, 0.29, 0.318),
      z + (z > 0 ? crown : 0) - y * y * 0.135,
    );
  }
  geometry.computeVertexNormals();
  const blade = mesh(bat, geometry, wood, 0, 0.437, 0);
  const side = new T.MeshStandardMaterial({ color: 0xeac389, roughness: 0.62 });
  blade.material = [
    side,
    side,
    new T.MeshStandardMaterial({ color: 0x122336 }),
    side,
    blade.material,
    side,
  ];
  blade.castShadow = false;
  rod(bat, 0, 0, 0, 0.021, 0.28, 0x102239).castShadow = false;
  for (let y = 0.055; y < 0.124; y += 0.008)
    rod(bat, 0, y, 0, 0.022, 0.004, 0x20a995).castShadow = false;


  const handsOnBat = [];
  const arm = new T.Vector3(), handle = new T.Vector3(), normal = new T.Vector3();
  const frame = new T.Matrix4(), inverseBat = new T.Quaternion();
  // Each fist wraps the handle at its own pivot. +X runs from palm to elbow,
  // +Y across the knuckles. The cuff and sleeve share the palm's frame.
  for (const side of [-1, 1]) {
    const hand = group(bat, 0, side * 0.06, 0);
    handsOnBat.push({ hand, side });
    const pads = group(hand, 0, 0, 0);
    pads.scale.z = -side;
    const ivory = 0xfffaf0, navy = 0x122b42, jade = 0x009788;
    function pad(x, y, z, w, h, d, color, radius = 0.01) {
      const part = mesh(pads, new RoundedBoxGeometry(w, h, d, 3, radius),
        color, x, y, z);
      part.castShadow = false;
      return part;
    }
    pad(0.007, 0, 0, 0.114, 0.103, 0.092, navy, 0.032);
    pad(0.045, 0, 0, 0.087, 0.103, 0.094, 0xe4e9e6, 0.029);
    // Stagger the padded knuckles and curve the fingertips around the grip.
    for (let i = 0; i < 4; i++) {
      const y = (i - 1.5) * 0.025;
      const tip = -0.044 + 0.004 * (i - 1) ** 2;
      pad(tip, y, 0.017, 0.034, 0.024, 0.066, ivory).rotation.y = -0.42;
      pad(tip + 0.029, y, 0.044, 0.044, 0.024, 0.032, ivory).rotation.y = -0.15;
      pad(0.031, y, 0.044, 0.044, 0.024, 0.029, ivory).rotation.y = 0.12;
    }
    pad(0.009, -0.038, -0.04, 0.084, 0.039, 0.037, ivory, 0.018)
      .rotation.z = -0.32;
    pad(0.057, 0, 0.037, 0.022, 0.085, 0.029, jade).rotation.y = 0.32;
    const sleeve = group(hand, 0, 0, 0);
    sleeve.rotation.z = pi / 2;
    const band = (at, top, bottom, length, color) => {
      mesh(sleeve, new T.CylinderGeometry(top, bottom, length, 28),
        color, 0, -at, 0).castShadow = false;
    };
    band(0.54, 0.041, 0.084, 0.89, navy);
    band(0.11, 0.05, 0.047, 0.078, ivory);
    band(0.085, 0.051, 0.05, 0.008, navy);
    band(0.111, 0.05, 0.049, 0.027, jade);
    band(0.146, 0.048, 0.047, 0.008, navy);
    band(0.176, 0.046, 0.047, 0.006, jade);
  }

  const legs = group(scene, -0.24, 0, 0);
  for (const side of [-1, 1]) {
    const pad = group(legs, 0.105 * side, 0, side < 0 ? -0.59 : -0.17);
    pad.rotation.y = side < 0 ? 0.36 : 1.06;
    const rounded = (x, y, z, w, h, d, tint) =>
      mesh(pad, new RoundedBoxGeometry(w, h, d, 2, 0.024), tint, x, y, z);
    rounded(0, 0.09, -0.052, 0.171, 0.16, 0.33, 0xfff8ee);
    rounded(0, 0.025, -0.052, 0.18, 0.045, 0.34, 0x122b44);
    rounded(0, 0.42, 0.005, 0.17, 0.61, 0.18, 0x14294b);
    rounded(0, 0.41, -0.09, 0.218, 0.55, 0.09, 0xf8f4e8);
    for (let i = -2; i <= 2; i++)
      rounded(i * 0.042, 0.376, -0.133, 0.039, 0.41, 0.047, 0xfffcf0);
    rounded(0, 0.65, -0.13, 0.222, 0.126, 0.085, 0xfffcf0);
    rounded(0, 0.57, -0.152, 0.202, 0.033, 0.035, 0x145852);
  }

  // Keep each trouser leg connected to the knee as the batter steps forward.
  const thighs = legs.children.map(() =>
    mesh(legs, new T.CylinderGeometry(0.124, 0.097, 1, 24), 0x172d56, 0, 0, 0),
  );
  const up = new T.Vector3(0, 1, 0),
    hip = new T.Vector3(),
    knee = new T.Vector3(),
    delta = new T.Vector3();
  function resize() {
    let a = innerWidth / innerHeight;
    camera.aspect = a;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(
        1.6,
        devicePixelRatio,
        Math.sqrt(2300000 / (innerWidth * innerHeight)),
      ),
    );
    renderer.setSize(innerWidth, innerHeight);

    const width = Math.min(1, a / 1.83);
    sky.repeat.set(width, 2.18);
    sky.offset.set((1 - width) / 2, 0.136 - (1 - 0.374) * 2.18);
  }
  resize();
  window.addEventListener("resize", resize);
  const gripMotion = new T.Vector3();
  const targetMotion = new T.Vector3();
  return function draw(
    time,
    phase,
    pos,
    swing,
    aim,
    line,
    ready,
    done,
    miss,
    duration,
    shot,
    stance,
    spin,
    view,
  ) {
    const immersive = view.immersive;
    let glance = 0;
    if (immersive) {
      glance = updateEyes(time, phase, pos, shot, view).look;
    } else {
      camera.position.set(0.54, 1.64, 3.35);
      camera.rotation.set(-0.16, 0.024, 0);
      if (camera.fov !== 58) {
        camera.fov = 58;
        camera.updateProjectionMatrix();
      }
    }
    const elapsed = shot ? phase - shot.t : 0;

    players.forEach((animate, i) =>
      animate(
        time,
        phase,
        pos,
        shot && i ? shot.runner(i - 1, elapsed) : null,
        spin,
        miss ? T.MathUtils.smoothstep(phase - duration, 0.12, 0.53) : 0,
      ),
    );

    athletes.updateMatrixWorld(true);
    const held =
      shot &&
      shot.collector >= 0 &&
      elapsed > shot.end &&
      elapsed < shot.release + 0.06;
    if (held) {
      grip.setFromMatrixPosition(hands[shot.collector].matrixWorld);
      const weight =
        T.MathUtils.smoothstep(elapsed, shot.end, shot.end + 0.09) *
        (1 -
          T.MathUtils.smoothstep(
            elapsed,
            shot.release - 0.025,
            shot.release + 0.06,
          ));
      pos = pos.map((v, i) =>
        T.MathUtils.lerp(v, grip.getComponent(i), weight),
      );
      pos[1] = Math.max(0.07, pos[1]);
    }
    const fieldCam = follow(
      shot,
      elapsed,
      pos,
      camera.aspect,
      immersive ? camera : null,
    );
    lawn.position.z = fieldCam || immersive ? -10 : -30;
    lawn.scale.y = fieldCam || immersive ? 1.84 : 1;
    bat.visible = !fieldCam && glance < 1.05;
    legs.visible = immersive;
    if (immersive) {
      const step =
        T.MathUtils.smoothstep(swing, 0, 0.13) *
        (1 - T.MathUtils.smoothstep(swing, 0.45, 0.88));
      legs.children[0].position.z = -0.59 - 0.16 * step;
      thighs.forEach((leg, i) => {
        hip.set(i ? 0.12 : -0.12, 0.93, 0.035);
        knee.copy(legs.children[i].position);
        knee.y = 0.61;
        delta.subVectors(hip, knee);
        leg.scale.y = delta.length();
        leg.position.lerpVectors(hip, knee, 0.5);
        leg.quaternion.setFromUnitVectors(up, delta.normalize());
      });
    }
    if (pos) ball.position.set(...pos);
    ball.scale.setScalar(
      fieldCam && !held
        ? 1.55
        : immersive && pos
          ? T.MathUtils.clamp(
              0.52 + camera.position.distanceTo(ball.position) * 0.084,
              0.55,
              shot ? 2.5 : 1.33,
            )
          : 1,
    );

    bails.forEach((b, i) => {
      const d = miss ? Math.min(0.58, Math.max(0, phase - duration)) : 0;
      const s = i ? 1 : -1;
      b.position.set(
        s * (0.048 + d * 0.78),
        Math.max(0.024, 0.736 + 1.5 * d - 4.91 * d * d),
        d * 1.45,
      );
      b.rotation.z = pi / 2 + s * d * 13;
    });
    ball.visible = spot.visible = !!pos;
    ring.visible = phase > -1.1 && !done && !shot;
    ring.position.z = immersive ? -2.28 : -1.4;
    ring.scale.setScalar(immersive ? 0.68 : 1);
    ring.position.x = line;
    ring.material.color.set(ready ? 0x37ffbd : 0xffffff);
    if (pos) {
      ball.rotation.set(time * 12, time * 7, 0.6);
      spot.position.set(pos[0], 0.01, pos[2]);
    }
    const a = camera.aspect;

    const lift = view.angle;
    const drive = T.MathUtils.smoothstep(swing, 0, 0.095);
    const finish = T.MathUtils.smoothstep(swing, 0.093, 0.29);
    const reset = T.MathUtils.smoothstep(swing, 0.32, 0.72);
    const move = (home, contact, follow) =>
      T.MathUtils.lerp(
        T.MathUtils.lerp(
          T.MathUtils.lerp(home, contact, drive),
          follow,
          finish,
        ),
        home,
        reset,
      );
    const adjustY = ((view.contactHeight ?? 0.55) - 0.55) * 0.36;
    // The blade extends along local +Y. Keep its toe below the two hands
    // in guard, then swing through vertical before lifting over the lead shoulder.
    const depth = immersive ? 0.87 : 1.06;
    const narrow = 1 - T.MathUtils.smoothstep(a, 0.5, 1.1);
    const home = Math.min(0.27, a * 0.36);
    // Pick up the bat as the ball approaches, keeping the central line clear.
    const pickup = T.MathUtils.smoothstep(phase / duration, 0.42, 0.87) *
      (1 - T.MathUtils.smoothstep(phase - duration, 0.16, 0.52));
    const readyY = -0.263 + lift * 0.092 + 0.004 * Math.sin(time * 1.8)
      + 0.035 * pickup - 0.13 * narrow;
    const lower = shot ? T.MathUtils.smoothstep(elapsed, 0.29, 0.75) : 0;
    bat.position.set(
      move(home, 0.18 + line * 0.5, -0.24 + aim * 0.15),
      move(readyY, -0.13 + adjustY, -0.12) - lower * 0.71,
      move(-depth, -depth - 0.15, -depth),
    );
    bat.rotation.set(
      move(0.52, 0.37, -0.32),
      move(0.16, -aim * 0.24, -0.46),
      move(-pi + (0.27 + 0.7 * lift + 0.16 * pickup) * Math.min(1, a + 0.1), -pi - 0.16, -pi - 2.18 + aim * 0.75),
    );
    if (immersive) {
      bat.position.y -= Math.min(0.6, glance * 0.6);
      bat.position.x += Math.sin(camera.rotation.y) * 0.23;
    }
    targetMotion.set(stance?.x ?? 0, stance?.y ?? 0, stance?.turn ?? 0);
    gripMotion.lerp(targetMotion, stance ? 0.86 : 0.5);
    const freedom = 1 - drive + reset;
    bat.position.x += freedom * gripMotion.x * Math.min(0.15, a * 0.16);
    bat.position.y += freedom * gripMotion.y * 0.145;
    bat.rotation.z += freedom * (-gripMotion.x * 0.26 + gripMotion.z * 0.15);
    bat.rotation.y += freedom * gripMotion.z * 0.34;
    if (shot?.type === "Sweep") bat.rotation.z += 0.46 * finish * (1 - reset);
    if (shot?.type === "Pull") bat.position.y += 0.12 * drive * (1 - reset);
    bat.scale.setScalar(
      immersive ? Math.min(1, 0.72 + a * 0.19) : Math.min(1, 0.74 + a * 0.25),
    );

    // Solve in bat space so camera turns and tracking don't twist the wrists.
    // Limit tilt along the grip as the elbows tuck in during follow-through.
    const across = finish * (1 - reset);
    inverseBat.copy(bat.quaternion).invert();
    for (const { hand, side } of handsOnBat) {
      arm.set(
        side < 0 ? -0.79 : 1.16 - 0.71 * across,
        side < 0 ? -0.79 : -0.32 - 0.63 * across,
        -0.13,
      ).sub(bat.position).applyQuaternion(inverseBat)
        .addScaledVector(hand.position, -bat.scale.x).normalize();
      // Keep the grip stable even when an elbow lines up with the handle.
      const tilt = T.MathUtils.clamp(arm.y, -0.25, 0.25);
      arm.set(arm.x, 0, Math.max(0.14, arm.z)).normalize();
      arm.y = tilt;
      arm.normalize();
      normal.set(-arm.z, 0, arm.x).normalize();
      handle.crossVectors(normal, arm);
      hand.quaternion.setFromRotationMatrix(frame.makeBasis(arm, handle, normal));
    }
    renderer.render(scene, fieldCam ?? camera);
  };
}
