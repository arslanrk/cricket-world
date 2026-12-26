import * as T from "three";

// Front and back of a wraparound jersey. The bottom margin is a white swatch
// for the vertex-coloured parts of the same mesh.
function kit(number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const c = canvas.getContext("2d");
  c.fillStyle = "white";
  c.fillRect(0, 0, 512, 320);
  const gradient = c.createLinearGradient(0, 0, 0, 288);
  gradient.addColorStop(0, "#0846b3");
  gradient.addColorStop(0.34, "#1277eb");
  gradient.addColorStop(1, "#07245a");
  c.fillStyle = gradient;
  c.fillRect(0, 0, 512, 288);
  for (let x = 0; x < 512; x += 256) {
    for (let i = 0; i < 12; i++) {
      c.strokeStyle = "#8bdfff28";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 107 + i * 12);
      c.lineTo(x + 128, 178 + i * 12);
      c.lineTo(x + 256, 107 + i * 12);
      c.stroke();
    }
    c.fillStyle = "#032559";
    c.fillRect(x - 22, 0, 44, 288);
    c.fillStyle = "#3cdef3";
    c.fillRect(x + 19, 0, 5, 288);
    c.fillStyle = "#ffba36";
    c.fillRect(x + 35, 9, 185, 9);
  }
  c.fillStyle = "white";
  c.textAlign = "center";
  c.font = "italic 900 30px Arial";
  c.fillText("CREASE", 128, 137, 111);
  c.font = "bold 23px Arial";
  c.fillText("CRICKET", 384, 82);
  c.font = "900 105px Arial";
  c.fillText(number, 384, 184, 112);
  c.fillStyle = "#ffd240";
  c.font = "bold 31px Arial";
  c.fillText("?", 161, 84);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.79,
  });
}
function bone(parent, x, y, z) {
  const joint = new T.Bone();
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

export function cricketer(parent, x, z, id) {
  const p = new T.Group();
  parent.add(p);
  const hips = bone(p, 0, 0.96, 0),
    body = bone(hips, 0, 0, 0),
    head = bone(body, 0, 0.736, 0);
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = bone(body, s * 0.207, 0.505, 0),
      elbow = bone(arm, 0, -0.316, 0);
    const palm = bone(elbow, 0, -0.336, 0);
    const leg = bone(hips, s * 0.093, 0, 0),
      knee = bone(leg, 0, -0.442, 0);
    limbs.push({ arm, elbow, palm, leg, knee, s });
  }
  p.updateMatrixWorld(true);
  const joints = [];
  p.traverse((o) => {
    if (o.isBone) joints.push(o);
  });
  const vertices = [],
    indices = [],
    colors = [],
    weights = [],
    bones = [],
    uv = [];
  // Sections run top to bottom. Their last parameter blends the next bone
  // across the inside and outside of each flexible knee, sleeve and elbow.
  function profile(
    root,
    tint,
    sections,
    next = root,
    count = 14,
    jersey = false,
  ) {
    const first = vertices.length / 3;
    const origin = new T.Vector3().setFromMatrixPosition(root.matrixWorld);
    const color = new T.Color(tint);
    const a = joints.indexOf(root),
      b = joints.indexOf(next);
    sections.forEach(([y, w, d, depth = 0, offset = 0, mix = 0], row) => {
      for (let j = 0; j <= count; j++) {
        const angle = (j / count - 0.25) * 2 * Math.PI;
        const sin = Math.sin(angle),
          cos = Math.cos(angle);
        vertices.push(
          origin.x + offset + w * sin,
          origin.y + y,
          origin.z + depth + d * cos,
        );
        const shade = 1 - 0.075 * Math.cos(angle * 6) * Math.sin(row * 3);
        colors.push(color.r * shade, color.g * shade, color.b * shade);
        weights.push(1 - mix, mix, 0, 0);
        bones.push(a, b, 0, 0);
        uv.push(
          ...(jersey
            ? [j / count, 0.125 + (0.87 * (y + 0.025)) / 0.635]
            : [0.5, 0.04]),
        );
        if (row && j) {
          const k = first + row * (count + 1) + j;
          indices.push(
            k - count - 2,
            k - 1,
            k,
            k - count - 2,
            k,
            k - count - 1,
          );
        }
      }
    });
  }
  function detail(root, color, x, y, z, w, h, d) {
    profile(
      root,
      color,
      [
        [y + h, 0.001, 0.001, z, x],
        [y + h * 0.6, w * 0.84, d * 0.84, z, x],
        [y, w, d, z, x],
        [y - h * 0.65, w * 0.84, d * 0.84, z, x],
        [y - h, 0.001, 0.001, z, x],
      ],
      root,
      8,
    );
  }
  const skin = [0xa96340, 0x834327, 0xb77348, 0x804329, 0xc98960][id % 5];
  const dark = 0x121927,
    navy = 0x08215a,
    blue = 0x0755cb,
    gold = 0xffb226,
    white = 0xfff9ed;
  profile(
    body,
    0xffffff,
    [
      [0.604, 0.062, 0.067],
      [0.565, 0.135, 0.095],
      [0.523, 0.215, 0.124],
      [0.477, 0.233, 0.144],
      [0.398, 0.218, 0.153, 0.008],
      [0.31, 0.19, 0.139],
      [0.202, 0.163, 0.12],
      [0.106, 0.159, 0.119],
      [0.082, 0.17, 0.124],
      [0.059, 0.165, 0.119],
      [0.031, 0.177, 0.127],
      [0.005, 0.178, 0.128],
      [-0.024, 0.163, 0.114],
    ],
    body,
    28,
    true,
  );
  profile(body, skin, [
    [0.72, 0.065, 0.068],
    [0.625, 0.064, 0.067],
    [0.56, 0.086, 0.074],
  ]);
  profile(body, gold, [
    [0.603, 0.084, 0.084],
    [0.583, 0.097, 0.088],
    [0.57, 0.092, 0.08],
  ]);
  detail(hips, navy, 0, -0.035, -0.012, 0.181, 0.113, 0.124);
  profile(
    head,
    skin,
    [
      [0.137, 0.024, 0.047],
      [0.103, 0.089, 0.101],
      [0.061, 0.102, 0.116],
      [0.009, 0.096, 0.113, 0.004],
      [-0.022, 0.094, 0.112, 0.008],
      [-0.076, 0.081, 0.096, 0.017],
      [-0.116, 0.057, 0.065, 0.046],
      [-0.133, 0.023, 0.037, 0.067],
    ],
    head,
    18,
  );
  detail(head, skin, 0, -0.026, 0.116, 0.017, 0.031, 0.021);
  for (const s of [-1, 1]) {
    detail(head, skin, s * 0.095, -0.021, 0, 0.014, 0.03, 0.018);
    detail(head, dark, s * 0.039, 0.011, 0.112, 0.029, 0.006, 0.006);
    detail(head, 0x301b12, s * 0.038, -0.004, 0.112, 0.018, 0.006, 0.006);
  }
  detail(head, 0x542b24, 0, -0.069, 0.113, 0.031, 0.004, 0.004);
  if (id % 3 !== 1) {
    profile(head, 0x291d19, [
      [-0.056, 0.084, 0.094, 0.017],
      [-0.096, 0.078, 0.093, 0.026],
      [-0.132, 0.046, 0.06, 0.053],
      [-0.139, 0.014, 0.024, 0.065],
    ]);
    detail(head, 0x271b13, 0, -0.052, 0.117, 0.043, 0.009, 0.007);
  }
  profile(head, dark, [
    [0.148, 0.035, 0.059],
    [0.117, 0.094, 0.108],
    [0.066, 0.105, 0.119],
    [0.03, 0.102, 0.114, -0.008],
  ]);
  if (id) {
    profile(head, navy, [
      [0.156, 0.01, 0.01],
      [0.139, 0.074, 0.082],
      [0.101, 0.103, 0.119],
      [0.047, 0.112, 0.126],
      [0.031, 0.111, 0.122],
    ]);
    detail(head, blue, 0, 0.033, 0.137, 0.106, 0.012, 0.074);
    detail(head, gold, 0, 0.075, 0.122, 0.018, 0.018, 0.006);
  }
  for (const { arm, elbow, palm, leg, knee, s } of limbs) {
    profile(arm, blue, [
      [0.056, 0.01, 0.018],
      [0.035, 0.059, 0.08],
      [0, 0.078, 0.093],
      [-0.075, 0.084, 0.092],
      [-0.14, 0.075, 0.081],
      [-0.192, 0.079, 0.084],
    ]);
    profile(arm, gold, [
      [-0.183, 0.08, 0.085],
      [-0.198, 0.08, 0.084],
    ]);
    profile(
      arm,
      skin,
      [
        [-0.18, 0.063, 0.066],
        [-0.233, 0.061, 0.065],
        [-0.284, 0.047, 0.055, 0, 0, 0.12],
        [-0.316, 0.048, 0.051, 0, 0, 0.5],
        [-0.353, 0.049, 0.055, 0, 0, 0.92],
        [-0.4, 0.052, 0.054, 0, 0, 1],
        [-0.488, 0.039, 0.043, 0, 0, 1],
        [-0.574, 0.03, 0.031, 0, 0, 1],
        [-0.607, 0.029, 0.031, 0, 0, 1],
      ],
      elbow,
    );
    profile(elbow, white, [
      [-0.215, 0.04, 0.044],
      [-0.26, 0.036, 0.038],
    ]);
    detail(palm, skin, 0, 0.014, 0, 0.033, 0.066, 0.044);
    detail(palm, skin, -s * 0.022, 0.007, 0.034, 0.019, 0.043, 0.018);
    for (let j = 0; j < 4; j++)
      detail(palm, skin, 0, -0.047, (j - 1.5) * 0.018, 0.016, 0.042, 0.011);
    profile(
      leg,
      navy,
      [
        [0.051, 0.071, 0.097],
        [0, 0.094, 0.118],
        [-0.089, 0.101, 0.117],
        [-0.227, 0.089, 0.102],
        [-0.354, 0.073, 0.081, 0, 0, 0.03],
        [-0.399, 0.075, 0.084, 0.004, 0, 0.18],
        [-0.443, 0.07, 0.078, 0.008, 0, 0.53],
        [-0.482, 0.071, 0.077, 0, 0, 0.87],
        [-0.53, 0.072, 0.079, -0.009, 0, 1],
        [-0.603, 0.073, 0.082, -0.01, 0, 1],
        [-0.718, 0.055, 0.064, -0.005, 0, 1],
        [-0.771, 0.058, 0.064, 0, 0, 1],
        [-0.802, 0.053, 0.06, 0, 0, 1],
        [-0.844, 0.059, 0.064, 0, 0, 1],
      ],
      knee,
    );
    detail(leg, blue, s * 0.089, -0.147, -0.004, 0.01, 0.17, 0.018);
    detail(knee, white, 0, -0.412, 0.055, 0.068, 0.066, 0.147);
    detail(knee, 0xff631f, 0, -0.46, 0.058, 0.071, 0.024, 0.149);
    detail(knee, blue, s * 0.061, -0.417, 0.052, 0.009, 0.018, 0.069);
  }
  const geo = new T.BufferGeometry();
  for (const [name, array, size] of [
    ["position", vertices, 3],
    ["color", colors, 3],
    ["skinWeight", weights, 4],
    ["uv", uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(array, size));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(bones, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const model = new T.SkinnedMesh(
    geo,
    kit([17, 23, 7, 32, 56, 8, 19, 44, 11, 63][id]),
  );
  p.add(model);
  model.bind(new T.Skeleton(joints));
  model.castShadow = true;
  model.frustumCulled = false;
  p.position.set(x, 0, z);
  return { p, body, hips, head, limbs };
}
