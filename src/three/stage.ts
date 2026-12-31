import * as THREE from "three";
import { GlyphPanel, GRID, type Draw } from "@/glyph/screen";
import { buildPhone, MATRIX_AT, type AnchorId, type Phone } from "./phone";
import { BLACK, WHITE } from "./panel-texture";

const FOV = 28;
const DIST = 30;
const TAN = Math.tan((FOV / 2) * (Math.PI / 180));

/** Everything the scroll timeline can move. */
export interface Pose {
  /** Position as a fraction of the visible half-width / half-height. */
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  explode: number;
  /** Depth of the part being shown; everything above it moves out of the way. */
  reach: number;
  /** 0 → 1 flies the camera into the Glyph Matrix until it fills the view. */
  dive: number;
  /** Fades the LEDs to the bare matrix colour. */
  dim: number;
}

export class PhoneStage {
  readonly pose: Pose = { x: 0, y: -2.2, z: 0, rx: 0.3, ry: -1.4, rz: 0.2, explode: 0, reach: 10, dive: 0, dim: 0 };
  readonly glyph = new GlyphPanel();
  draw: Draw = () => {};
  onFrame: (() => void) | null = null;
  /** 0 off-stage, 1 in place. Kept apart from the pose so the entrance never fights scrolling. */
  enter = 1;
  /** 1 fills the view with the matrix, above 1 closes in on the middle LED. Used by the opening shot. */
  zoom = 0;
  /** Extra tilt from scroll speed; decays by itself. */
  kick = 0;
  /** Stops idle drift and pointer lean. */
  still = false;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  private rig = new THREE.Group();
  private phone!: Phone;
  private key = new THREE.DirectionalLight("#ffffff", 2.4);
  private env: THREE.Texture;
  private width = 1;
  private height = 1;
  private shade!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private pointer = { x: 0, y: 0 };
  private lean = { x: 0, y: 0 };
  private press = 0;
  private spin = 0;
  private raf = 0;
  private last = 0;
  private dark: boolean;
  private pendingTheme: boolean | null = null;
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, dark: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.env = studio(this.renderer);
    this.scene.environment = this.env;
    this.camera.position.z = DIST;
    this.key.position.set(-9, 13, 20);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    Object.assign(this.key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
    this.shade = softShadow();
    this.rig.add(this.shade);
    this.scene.add(this.rig, this.key, this.key.target);
    this.dark = dark;
    this.mount(dark);
  }

  private mount(dark: boolean) {
    this.dark = dark;
    const palette = dark ? BLACK : WHITE;
    if (this.phone) {
      this.rig.remove(this.phone.root);
      this.phone.dispose();
    }
    this.phone = buildPhone(palette, this.renderer.capabilities.getMaxAnisotropy());
    this.rig.add(this.phone.root);
    this.scene.environmentIntensity = dark ? 0.62 : 0.56;
    this.key.intensity = dark ? 1.9 : 1.15;
  }

  /** Turns the phone over once and swaps its colour while it is edge-on. */
  setDark(dark: boolean, animate: boolean) {
    if (dark === (this.pendingTheme ?? this.dark)) return;
    if (!animate) return this.mount(dark);
    this.pendingTheme = dark;
    this.spin = 1;
  }

  get aspect() {
    return this.width / this.height;
  }

  resize(w: number, h: number) {
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 768 ? 1.75 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  point(x: number, y: number) {
    this.pointer.x = (x / this.width) * 2 - 1;
    this.pointer.y = (y / this.height) * 2 - 1;
  }

  pressButton() {
    this.press = 1;
    this.glyph.ripple(12, 12, performance.now() / 1000);
  }

  /** Which part of the phone is under a viewport point. */
  pick(x: number, y: number): "button" | "matrix" | null {
    this.ray.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera);
    const hit = this.ray.intersectObjects([this.phone.button, this.phone.matrixHit], false)[0];
    if (!hit) return null;
    return hit.object === this.phone.button ? "button" : "matrix";
  }

  touchMatrix(x: number, y: number) {
    this.ray.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera);
    const hit = this.ray.intersectObject(this.phone.matrixHit, false)[0];
    if (!hit) return;
    const p = this.phone.matrixHit.worldToLocal(hit.point.clone());
    this.glyph.ripple((p.x / MATRIX_AT.r) * 12.5 + 12, 12 - (p.y / MATRIX_AT.r) * 12.5, performance.now() / 1000);
  }

  project(id: AnchorId) {
    this.phone.anchors[id].getWorldPosition(this.v).project(this.camera);
    return { x: ((this.v.x + 1) / 2) * this.width, y: ((1 - this.v.y) / 2) * this.height };
  }

  start() {
    if (this.raf) return;
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      this.render(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  render(now = performance.now()) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const { pose, rig, phone } = this;
    const t = now / 1000;
    const dive = Math.max(pose.dive, this.zoom);
    const calm = Math.max(0, 1 - dive);
    const away = 1 - this.enter;
    const drift = this.still ? 0 : 1;

    const ease = 1 - Math.exp(-dt * 5);
    this.lean.x += (this.pointer.x - this.lean.x) * ease;
    this.lean.y += (this.pointer.y - this.lean.y) * ease;

    if (this.spin > 0) {
      const before = this.spin;
      this.spin = Math.max(0, this.spin - dt / 0.9);
      if (before > 0.5 && this.spin <= 0.5 && this.pendingTheme !== null) {
        const dark = this.pendingTheme;
        this.pendingTheme = null;
        this.mount(dark);
      }
    }
    // Rotate out to edge-on, then back in from the opposite edge
    const s = this.spin;
    const turn = s > 0.5 ? (1 - (s - 0.5) * 2) ** 2 : s > 0 ? -((s * 2) ** 2) : 0;

    this.kick *= Math.exp(-dt * 4);
    // The softboxes slide around the phone, so highlights travel over glass and metal
    this.scene.environmentRotation.set(
      this.lean.y * 0.25 * drift,
      0,
      (this.lean.x * 0.5 + Math.sin(t * 0.22) * 0.3) * drift + pose.rz * 0.8,
    );
    rig.rotation.set(
      (pose.rx + this.kick + away * 0.9 + (this.lean.y * 0.09 + Math.sin(t * 0.7) * 0.012) * drift) * calm,
      (pose.ry + away * 2.4 + (this.lean.x * 0.14 + Math.sin(t * 0.5) * 0.02) * drift) * calm + (turn * Math.PI) / 2,
      pose.rz * calm,
    );

    const halfH = TAN * DIST;
    const halfW = halfH * this.aspect;
    let x = pose.x * halfW;
    let y = pose.y * halfH + Math.sin(t * 0.8) * 0.06 * calm * drift - away * halfH * 2.6;
    let z = pose.z;
    if (dive > 0) {
      const end = (0.86 * MATRIX_AT.r) / (TAN * Math.hypot(1, this.aspect));
      const front = 0.36;
      const from = DIST - pose.z - front;
      const d = Math.exp(THREE.MathUtils.lerp(Math.log(from), Math.log(end), dive));
      // Slide the matrix to the optical axis at a constant apparent speed
      const k = (d / from) * calm;
      x = (x + MATRIX_AT.x) * k - MATRIX_AT.x;
      y = (y + MATRIX_AT.y) * k - MATRIX_AT.y;
      z = DIST - d - front;
    }
    rig.position.set(x, y, z);
    phone.explode(pose.explode, pose.reach);
    phone.glass(1 - Math.min(1, dive * 1.6));
    const flat = (1 - Math.min(1, pose.explode * 1.6)) * (1 - Math.min(1, dive * 2)) * (1 - away);
    this.shade.material.opacity = flat * Math.max(0, Math.cos(rig.rotation.y)) * (this.dark ? 0.5 : 0.2);
    this.shade.visible = flat > 0.01;
    phone.matrixUniforms.dim.value = pose.dim;

    this.press = Math.max(0, this.press - dt * 4.5);
    phone.button.position.z = 0.32 - Math.sin(this.press * Math.PI) * 0.06;
    phone.recording(this.press > 0 ? 2.2 : 0);

    this.glyph.step(this.draw, t, dt);
    const px = phone.leds.image.data as Uint8Array;
    for (let row = 0; row < GRID; row++)
      for (let col = 0; col < GRID; col++)
        px[(GRID - 1 - row) * GRID + col] = Math.round(this.glyph.lit[row * GRID + col] * 255);
    phone.leds.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
    this.onFrame?.();
  }

  dispose() {
    this.stop();
    this.phone.dispose();
    this.shade.geometry.dispose();
    this.shade.material.map?.dispose();
    this.shade.material.dispose();
    this.env.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
  }
}

/** What the phone would cast on a wall behind it: far too soft for a shadow map. */
function softShadow() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 448;
  const x = c.getContext("2d")!;
  // Draw off-canvas and keep only the blurred shadow; works where ctx.filter does not
  x.shadowColor = "#000";
  x.shadowBlur = 70;
  x.shadowOffsetX = 1000;
  x.beginPath();
  x.roundRect(70 - 1000, 74, 116, 300, 26);
  x.fill();
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(17.2, 24.4),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
  );
  mesh.position.set(1.5, -1.9, -4);
  mesh.renderOrder = -1;
  return mesh;
}

/** A product-photography tent: one big overhead softbox, two strips, grey walls. */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const box = (w: number, h: number, i: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.background = new THREE.Color(0.6, 0.6, 0.615);
  box(12, 7, 5, -3, 9, 7);
  box(2.4, 14, 6, -11, 0, 5);
  box(2, 14, 3.2, 11, 2, 4);
  box(14, 5, 0.06, 0, -8, 6);
  // Hard-edged strips straight ahead: the reflections that sweep the cover glass
  box(0.9, 16, 7, -4.6, 1, 11);
  box(0.35, 16, 5, -3.2, 1, 11);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.012).texture;
  pmrem.dispose();
  s.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return tex;
}
