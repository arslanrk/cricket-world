import * as T from "three";
import { centre, radius } from "./fielding";

// A separate field camera keeps the first-person bat out of broadcast shots.
export function broadcast(scene, sky) {
  const camera = new T.PerspectiveCamera(40, 1, 0.08, 190);
  const arena = new T.Group();
  scene.add(arena);
  const seating = sky.clone();
  seating.wrapS = T.MirroredRepeatWrapping;
  seating.repeat.set(3, 0.86);
  seating.offset.set(0, 0.14);
  const wall = new T.Mesh(
    new T.CylinderGeometry(68, 68, 38, 192, 1, true),
    new T.MeshBasicMaterial({ side: T.BackSide, map: seating }),
  );

  // Blend the upper strip of the panoramic stands into the open sky.
  wall.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02624,.15293,.48515),smoothstep(.923,.999,vMapUv.y));",
    );
  };
  wall.position.set(0, 18.9, centre);
  arena.add(wall);
  // Raised rope with a dark contact shadow and alternating boundary cushions.
  for (const [y, width, color] of [
    [0.012, 0.136, 0x354619],
    [0.092, 0.092, 0xfff7dd],
  ]) {
    const rope = new T.Mesh(
      new T.TorusGeometry(radius, width, 8, 320),
      new T.MeshBasicMaterial({ color }),
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.set(0, y, centre);
    arena.add(rope);
  }
  const panel = document.createElement("canvas");
  panel.width = 1024;
  panel.height = 96;
  const ctx = panel.getContext("2d");
  ctx.fillStyle = "#07203d";
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = "#08a781";
  ctx.fillRect(512, 0, 512, 96);
  ctx.fillStyle = "white";
  ctx.font = "italic 900 76px Arial";
  ctx.textAlign = "center";
  for (let x of [256, 768]) ctx.fillText("/// CREASE", x, 75);
  const map = new T.CanvasTexture(panel);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.repeat.x = 36;
  const boards = new T.Mesh(
    new T.CylinderGeometry(62, 62, 1.04, 192, 1, true),
    new T.MeshBasicMaterial({ map, side: T.BackSide }),
  );
  boards.scale.x = -1;
  boards.position.set(0, 0.52, centre);
  arena.add(boards);
  const trail = [];
  const geo = new T.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 30; i++) {
    const bead = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        color: 0xfff2a5,
        transparent: true,
        opacity: 0.85 * (1 - i / 30),
        depthWrite: false,
      }),
    );
    bead.scale.setScalar(0.061 * (1 - i / 32));
    arena.add(bead);
    trail.push(bead);
  }
  const highlight = new T.Mesh(
    new T.RingGeometry(0.18, 0.208, 48),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    }),
  );
  highlight.renderOrder = 8;
  arena.add(highlight);
  const skyBlue = new T.Color(0x2d6db9);
  return (shot, t, pos, aspect, eyes) => {
    const following = !!shot && t > 0.1;
    arena.visible = !!eyes || following;
    scene.background = arena.visible ? skyBlue : sky;
    if (!arena.visible) return null;

    highlight.visible = false;
    for (const bead of trail) bead.visible = false;
    if (!following) return null;
    camera.aspect = aspect;
    const { dx, dz, end, runs, collector, release } = shot;
    const [x, y, z] = pos;
    const loft = runs === 6;
    const zoom = T.MathUtils.smoothstep(t / end, 0.23, 1);
    const returning =
      collector >= 0
        ? T.MathUtils.smoothstep(t, release - 0.48, release + 0.27)
        : 0;
    const side = dx < 0 ? -1 : 1;
    const wide =
      collector < 0 ? 1 : 1 - T.MathUtils.smoothstep(t / end, 0.5, 0.99);
    const offset =
      (aspect < 0.85 ? 4 : 8) * (1 - 0.41 * zoom) + returning * 4 + wide * 4;
    const behind =
      (loft ? 24 : 11) - zoom * 3 + returning * 4 + (loft ? 0 : wide * 7);
    const height =
      (loft ? 7 + y * 0.79 : 5.5) - zoom * 2.6 + returning * 5 + wide * 2.5;
    // Ease along the line rather than chasing each bounce vertically.
    camera.position.set(
      x - dx * behind - dz * side * offset,
      height,
      z - dz * behind + dx * side * offset,
    );
    camera.fov = (aspect < 0.85 ? 51 : 40) - zoom * 5;
    camera.updateProjectionMatrix();
    camera.lookAt(x, loft ? y * 0.78 + 0.3 : 0.62 + y * 0.32 + wide * 0.8, z);
    highlight.position.set(x, y, z);
    const range = (eyes ?? camera).position.distanceTo(highlight.position);
    const scale = range / 14;
    highlight.scale.setScalar(scale);
    highlight.quaternion.copy((eyes ?? camera).quaternion);
    highlight.visible = collector < 0 || t < end || t > release;
    for (let i = 0; i < trail.length; i++) {
      const prev = Math.max(0, t - (i + 1) * 0.0037);
      trail[i].position.set(...shot.position(prev));
      trail[i].scale.setScalar(
        0.061 * (1 - i / 32) * (eyes ? Math.max(1, range / 22) : 1),
      );
      trail[i].visible = t < end || (t > release + 0.06 && collector >= 0);
    }
    return eyes ? null : camera;
  };
}
