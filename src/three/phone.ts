import * as THREE from "three";
import { GRID } from "@/glyph/screen";
import { paintPanel, PANEL, type PhonePalette } from "./panel-texture";

/*
 * The back of a Phone (3), built from measurements of a straight-on photograph.
 * Positions are written in photo pixels and converted to centimetres
 * (75.6 × 160.6 mm body), which keeps every part checkable against the source.
 */
const PX = 135.2;
const X = (x: number) => (x - 536) / PX;
const Y = (y: number) => (1125 - y) / PX;
const L = (d: number) => d / PX;

export const MATRIX_AT = { x: X(846), y: Y(242), r: L(129) };

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number) {
  const s = new THREE.Shape();
  const [l, t, R, b, k] = [X(x0), Y(y0), X(x1), Y(y1), L(r)];
  s.moveTo(l + k, b);
  s.lineTo(R - k, b);
  s.absarc(R - k, b + k, k, -Math.PI / 2, 0, false);
  s.lineTo(R, t - k);
  s.absarc(R - k, t - k, k, 0, Math.PI / 2, false);
  s.lineTo(l + k, t);
  s.absarc(l + k, t - k, k, Math.PI / 2, Math.PI, false);
  s.lineTo(l, b + k);
  s.absarc(l + k, b + k, k, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** How far each named part lifts when the phone is apart. */
export const DEPTH = { cameras: 6.8, coil: 3.6, battery: 2.5, board: 1.3 };

export type AnchorId = "cameras" | "board" | "battery" | "coil";

export interface Phone {
  root: THREE.Group;
  /** 0 assembled, 1 fully apart. Layers above `reach` lift clear of the view. */
  explode: (k: number, reach: number) => void;
  /** Meshes that respond to a press on the Glyph Button. */
  button: THREE.Mesh;
  matrixHit: THREE.Mesh;
  anchors: Record<AnchorId, THREE.Object3D>;
  leds: THREE.DataTexture;
  matrixUniforms: { dim: { value: number } };
  /** Reflection strength of the cover glass. */
  glass: (k: number) => void;
  recording: (on: number) => void;
  dispose: () => void;
}

export function buildPhone(p: PhonePalette, maxAnisotropy: number): Phone {
  const root = new THREE.Group();
  const layers: { g: THREE.Group; depth: number }[] = [];
  const layer = (depth: number) => {
    const g = new THREE.Group();
    root.add(g);
    layers.push({ g, depth });
    return g;
  };

  const std = (color: string, roughness = 0.6, metalness = 0, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

  const add = (
    g: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    x = 0,
    y = 0,
    z = 0,
    shadow = true,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    g.add(m);
    return m;
  };

  const extrude = (shape: THREE.Shape, depth: number, bevel = 0.02, segments = 2) =>
    new THREE.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelOffset: -bevel,
      bevelSegments: segments,
      curveSegments: 24,
    }).translate(0, 0, bevel);

  const disc = (r: number, h: number, seg = 64) =>
    new THREE.CylinderGeometry(L(r), L(r), h, seg).rotateX(Math.PI / 2);

  /* ------------------------------------------------------------- display */
  const display = layer(-2.2);
  add(display, extrude(roundedRect(33, 46, 1039, 2204, 126), 0.12, 0.04), std(p.display, 0.12), 0, 0, -0.5);

  /* ------------------------------------------------------------- chassis */
  const chassis = layer(0);
  const ring = roundedRect(25, 38, 1047, 2212, 132);
  ring.holes.push(roundedRect(70, 80, 1002, 2170, 98));
  const frameMat = std(p.frame, 0.34, p.dark ? 0.55 : 0.12);
  add(chassis, extrude(ring, 0.8, 0.11, 5), frameMat, 0, 0, -0.42);
  add(chassis, extrude(roundedRect(60, 72, 1012, 2178, 100), 0.1, 0), std(p.midframe, 0.45, 0.5), 0, 0, -0.36);
  // Antenna breaks and side keys
  const breakMat = std(p.antenna, 0.7);
  const breaks: [number, number, "h" | "v"][] = [
    [255, 38, "h"], [815, 38, "h"], [425, 2212, "h"], [645, 2212, "h"],
    [25, 480, "v"], [25, 806, "v"], [25, 1548, "v"], [1047, 572, "v"], [1047, 1636, "v"],
  ];
  for (const [bx, by, o] of breaks)
    add(
      chassis,
      new THREE.BoxGeometry(o === "h" ? L(16) : 0.02, o === "h" ? 0.02 : L(12), 0.6),
      breakMat, X(bx), Y(by), -0.02, false,
    );
  for (const [kx, y0, y1] of [[22, 870, 1024], [22, 1176, 1300], [1050, 748, 914], [1050, 968, 1130]])
    add(chassis, new THREE.BoxGeometry(0.1, L(y1 - y0), 0.24), frameMat, X(kx), Y((y0 + y1) / 2), -0.02);

  /* ------------------------------------------------- main board, battery */
  const board = layer(DEPTH.board);
  const pcb = std(p.pcb, 0.7, 0.1);
  add(board, extrude(roundedRect(84, 94, 988, 700, 70), 0.06, 0), pcb, 0, 0, -0.2);
  add(board, extrude(roundedRect(84, 690, 366, 1500, 10), 0.06, 0), pcb, 0, 0, -0.2);
  add(board, extrude(roundedRect(120, 1960, 960, 2150, 40), 0.06, 0), pcb, 0, 0, -0.2);
  const chip = std(p.chip, 0.35, 0.3);
  const can = std(p.can, 0.3, 0.85);
  const chips: [number, number, number, number, THREE.Material][] = [
    [120, 770, 200, 200, can], [140, 1010, 160, 130, chip], [110, 1180, 90, 90, chip],
    [220, 1180, 110, 170, can], [120, 1390, 210, 60, chip], [700, 440, 220, 180, can],
    [400, 420, 120, 90, chip], [560, 560, 90, 90, chip], [420, 560, 100, 110, chip],
    [160, 1995, 130, 100, can], [640, 2000, 220, 90, chip], [430, 2010, 120, 80, chip],
  ];
  for (const [cx, cy, w, h, m] of chips)
    add(board, new THREE.BoxGeometry(L(w), L(h), 0.08), m, X(cx + w / 2), Y(cy + h / 2), -0.1);
  const passives = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.04, 0.04), can, 90);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    // Deterministic scatter on the three boards
    const a = Math.sin(i * 127.1) * 43758.5453;
    const b = Math.sin(i * 311.7) * 24634.6345;
    const u = a - Math.floor(a);
    const v = b - Math.floor(b);
    const zone = i % 3;
    const at =
      zone === 0 ? [380 + u * 580, 130 + v * 540] : zone === 1 ? [100 + u * 250, 730 + v * 740] : [150 + u * 780, 1975 + v * 160];
    m4.makeTranslation(X(at[0]), Y(at[1]), -0.12);
    passives.setMatrixAt(i, m4);
  }
  board.add(passives);

  const cell = layer(DEPTH.battery);
  const batteryGeo = extrude(roundedRect(392, 726, 980, 1930, 26), 0.32, 0.05, 3);
  add(cell, batteryGeo, std(p.battery, 0.5, 0.2), 0, 0, -0.22);
  const print = batteryPrint(p);
  add(
    cell,
    new THREE.PlaneGeometry(L(520), L(1040)),
    new THREE.MeshStandardMaterial({ map: print, transparent: true, roughness: 0.7 }),
    X(686), Y(1328), 0.102, false,
  );

  /* ------------------------------------------------------ wireless coil */
  const coil = layer(DEPTH.coil);
  add(coil, new THREE.RingGeometry(L(120), L(300), 96), std(p.ferrite, 0.9, 0, { side: THREE.DoubleSide }), X(690), Y(712), 0.12);
  const wire = std(p.coil, 0.28, 0.9);
  for (let i = 0; i < 11; i++)
    add(coil, new THREE.TorusGeometry(L(150 + i * 13), 0.034, 8, 110), wire, X(690), Y(712), 0.15);

  /* ---------------------------------------------------- the visible back */
  const back = layer(5);
  const w = X(PANEL.x1) - X(PANEL.x0);
  const h = Y(PANEL.y0) - Y(PANEL.y1);
  const plate = roundedRect(PANEL.x0, PANEL.y0, PANEL.x1, PANEL.y1, 92);
  add(back, extrude(plate, 0.12, 0), std(p.panels.right, 0.7), 0, 0, 0.17);
  const face = new THREE.ShapeGeometry(plate, 24);
  const pos = face.attributes.position;
  const uv = face.attributes.uv;
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, (pos.getX(i) - X(PANEL.x0)) / w, (pos.getY(i) - Y(PANEL.y1)) / h);
  const tex = (mode: "color" | "height") => {
    const t = new THREE.CanvasTexture(paintPanel(p, mode));
    if (mode === "color") t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    return t;
  };
  add(
    back, face,
    new THREE.MeshStandardMaterial({
      map: tex("color"), bumpMap: tex("height"), bumpScale: 2.2, roughness: 0.56,
      metalness: p.dark ? 0.25 : 0,
    }),
    0, 0, 0.292,
  );

  const redMat = new THREE.MeshStandardMaterial({ color: p.red, roughness: 0.5, emissive: p.redLit, emissiveIntensity: 0 });
  add(back, new THREE.BoxGeometry(L(54), L(54), 0.05), redMat, X(410), Y(686), 0.31);

  const buttonMat = std(p.button, 0.38, p.dark ? 0.3 : 0);
  const button = add(back, new THREE.CylinderGeometry(L(80), L(82), 0.09, 72).rotateX(Math.PI / 2), buttonMat, X(900), Y(1050), 0.32);

  const steel = std(p.steel, 0.22, 1);
  const slot = std("#3a3a3d", 0.6, 0.6);
  for (const [sx, sy] of [[118, 136], [385, 112], [966, 112], [104, 2118], [447, 2125], [603, 2016]]) {
    add(back, disc(19, 0.05, 28), steel, X(sx), Y(sy), 0.31);
    for (const a of [0.5, 0.5 + Math.PI / 2]) {
      const s = add(back, new THREE.BoxGeometry(L(20), L(5), 0.012), slot, X(sx), Y(sy), 0.336, false);
      s.rotation.z = a;
    }
  }

  /* ------------------------------------------- cameras, flash and matrix */
  const modules = layer(DEPTH.cameras);
  const black = std("#0d0d0f", 0.42, 0.35);
  const gloss = new THREE.MeshPhysicalMaterial({
    color: "#06071a", roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    emissive: "#0b0d3a", emissiveIntensity: 0.5, iridescence: 0.5, iridescenceIOR: 1.9, iridescenceThicknessMaximum: 190,
  });
  const lens = (cx: number, cy: number, r: number, height: number) => {
    const R = L(r);
    const profile = [
      [0, height - 0.13], [R * 0.4, height - 0.13], [R * 0.44, height - 0.1], [R * 0.7, height - 0.03],
      [R * 0.74, height - 0.012], [R * 0.86, height], [R * 0.95, height - 0.012], [R, height - 0.06], [R, 0],
    ]
      .reverse()
      .map(([a, b]) => new THREE.Vector2(a, b));
    add(modules, new THREE.LatheGeometry(profile, 80).rotateX(Math.PI / 2), black, X(cx), Y(cy), 0.27);
    add(modules, new THREE.TorusGeometry(R * 0.72, 0.008, 8, 80), steel, X(cx), Y(cy), 0.27 + height - 0.018, false);
    const dome = new THREE.SphereGeometry(R * 0.62, 48, 20, 0, Math.PI * 2, 0, Math.PI / 5).rotateX(Math.PI / 2);
    add(modules, dome, gloss, X(cx), Y(cy), 0.27 + height - 0.1 - R * 0.62 * Math.cos(Math.PI / 5) + 0.01, false);
  };
  // Periscope on its teardrop plate
  const drop = new THREE.Shape();
  drop.absarc(X(268), Y(172), L(84), 2.36, -0.62, true);
  drop.lineTo(X(238), Y(322));
  drop.absarc(X(162), Y(273), L(92), -0.65, 2.4, true);
  add(modules, extrude(drop, 0.06, 0.012), std(p.panels.teardrop, 0.5), 0, 0, 0.285);
  add(modules, disc(42, 0.02, 40), std(p.button, 0.5), X(270), Y(168), 0.35);
  add(modules, disc(12, 0.022, 24), std(p.steel, 0.4, 0.5), X(270), Y(168), 0.352);
  lens(162, 273, 88, 0.24);
  lens(224, 558, 98, 0.42);
  lens(535, 558, 98, 0.42);

  // Flash
  add(modules, disc(144, 0.05, 90), std(p.panels.flashBase, 0.5), X(535), Y(240), 0.3);
  add(modules, disc(128, 0.06, 90), std(p.button, 0.42), X(535), Y(228), 0.33);
  add(modules, disc(26, 0.02, 36), std(p.flash, 0.2, 0.1), X(535), Y(240), 0.365);

  // Glyph Matrix
  add(modules, new THREE.TorusGeometry(L(147), 0.03, 12, 100), std("#0a0a0b", 0.25, 0.4), X(846), Y(242), 0.35);
  add(modules, disc(147, 0.06, 100), std("#111013", 0.5), X(846), Y(242), 0.315);
  const leds = new THREE.DataTexture(new Uint8Array(GRID * GRID), GRID, GRID, THREE.RedFormat);
  leds.magFilter = leds.minFilter = THREE.NearestFilter;
  const matrixUniforms = {
    leds: { value: leds },
    ink: { value: new THREE.Color("#131214") },
    dim: { value: 0 },
  };
  const matrixHit = add(
    modules,
    new THREE.CircleGeometry(L(144), 90),
    new THREE.ShaderMaterial({
      uniforms: matrixUniforms,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform sampler2D leds; uniform vec3 ink; uniform float dim;
        const float R = ${L(129).toFixed(5)};
        void main(){
          vec2 g = (vP / R * 0.5 + 0.5) * 25.0;
          vec2 id = floor(g);
          vec2 f = fract(g) - 0.5;
          vec2 c = id - 12.0;
          float on = step(dot(c, c), 153.5);
          float v = texture2D(leds, (id + 0.5) / 25.0).r * on;
          float aa = fwidth(g.x) * 0.8;
          float s = mix(0.27, 0.39, v);
          float d = max(abs(f.x), abs(f.y));
          // Up close each LED is a soft-cornered window over a hot centre
          float close = 1.0 - smoothstep(0.03, 0.12, aa);
          vec2 q = abs(f) - (s - 0.07);
          float round = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.07 + s;
          d = mix(d, round, close);
          float cell = 1.0 - smoothstep(s - aa, s + aa, d);
          cell = mix(cell, 4.0 * s * s, smoothstep(0.35, 0.9, aa));
          // light bleeding from lit neighbours
          float halo = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 o = vec2(float(x), float(y));
            float n = texture2D(leds, (id + o + 0.5) / 25.0).r;
            halo += n * exp(-dot(f - o, f - o) * 2.6);
          }
          vec3 col = ink + cell * on * 0.018 + halo * vec3(0.055, 0.052, 0.046);
          float hot = mix(1.0, 0.8 + 0.2 * exp(-dot(f, f) * 9.0), close);
          col = mix(col, vec3(1.0, 0.985, 0.95) * hot, cell * v);
          gl_FragColor = vec4(mix(col, ink, dim), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
    X(846), Y(242), 0.352, false,
  );

  /* --------------------------------------------------------- cover glass */
  const cover = layer(8.8);
  // Black and additive, so only the reflections survive
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: "#000", roughness: 0.05, specularIntensity: 0, clearcoat: 1, clearcoatRoughness: 0.03,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  // The key light would mirror off a flat sheet as one white flash; keep the softboxes only
  glassMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      "#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0);\nclearcoatSpecularDirect = vec3(0.0);",
    );
  };
  add(cover, new THREE.ShapeGeometry(roundedRect(62, 74, 1010, 2176, 104), 24), glassMat, 0, 0, 0.372, false);
  const edge = roundedRect(56, 68, 1016, 2182, 108);
  edge.holes.push(roundedRect(62, 74, 1010, 2176, 104));
  const edgeMat = std(p.glassEdge, 0.2, 0.2, { transparent: true, opacity: 0 });
  add(cover, extrude(edge, 0.05, 0), edgeMat, 0, 0, 0.33, false);

  /* ------------------------------------------------------------- anchors */
  const anchor = (g: THREE.Object3D, ax: number, ay: number, z: number) => {
    const o = new THREE.Object3D();
    o.position.set(X(ax), Y(ay), z);
    g.add(o);
    return o;
  };

  return {
    root,
    explode(k, reach) {
      for (const { g, depth } of layers) {
        const clear = Math.min(1, Math.max(0, (depth - reach) / 1.1));
        g.position.z = depth * k + clear * clear * (3 - 2 * clear) * 13;
      }
      edgeMat.opacity = Math.min(1, k * 3);
    },
    button,
    matrixHit,
    anchors: {
      cameras: anchor(modules, 224, 558, 0.65),
      board: anchor(board, 220, 870, 0),
      battery: anchor(cell, 500, 1700, 0.12),
      coil: anchor(coil, 560, 940, 0.18),
    },
    leds,
    matrixUniforms,
    glass(k) {
      glassMat.opacity = k * 0.24;
      glassMat.visible = k > 0.01;
    },
    recording(on) {
      redMat.emissiveIntensity = on;
    },
    dispose() {
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        for (const m of [o.material].flat() as THREE.Material[]) {
          for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
          m.dispose();
        }
      });
      leds.dispose();
    },
  };
}

function batteryPrint(p: PhonePalette) {
  const c = document.createElement("canvas");
  c.width = 520;
  c.height = 1040;
  const x = c.getContext("2d")!;
  x.fillStyle = p.batteryInk;
  x.font = "900 128px 'Doto Variable', monospace";
  x.fillText("5,150", 34, 150);
  x.font = "400 40px 'Roboto Variable', sans-serif";
  x.fillText("mAh", 38, 210);
  x.font = "400 26px 'Roboto Variable', sans-serif";
  ["Rechargeable Li-ion", "Four years in and still", "holding a charge"].forEach((s, i) => x.fillText(s, 38, 900 + i * 36));
  x.lineWidth = 3;
  x.strokeStyle = p.batteryInk;
  x.strokeRect(16, 16, 488, 1008);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
