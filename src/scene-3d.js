/* ==========================================================================
   The Art of Lynn: 3D-scènes met three.js
   Parels met parelmoerglans, een gouden ring en een golvend satijnen lint,
   in rustige ivoor- en champagnetinten.

   Gebruik in de HTML:  <canvas class="scene-3d" data-scene="hero|page|cta"
                                [data-anchor=".selector"] [data-seed="1.4"] aria-hidden="true">
   - hero: compositie rond het element uit data-anchor (de boogfoto)
   - page: compositie rechts in de paginakop
   - cta:  parels aan weerszijden van de afsluitende call-to-action

   Bron van assets/js/scene-3d.js. Opnieuw bouwen: zie src/package.json.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  SphereGeometry, TorusGeometry, BufferGeometry, BufferAttribute, Vector3, Color,
  MeshPhysicalMaterial, DirectionalLight, HemisphereLight, PMREMGenerator,
  ACESFilmicToneMapping, SRGBColorSpace, DoubleSide, MathUtils, Timer
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = () => window.innerWidth < 768;

/* ---------- materialen (gedeeld tussen scènes) ---------- */
function makeMaterials() {
  return {
    pearl: new MeshPhysicalMaterial({
      color: new Color('#e9dccd'), roughness: 0.24, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.12,
      iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [300, 720],
      sheen: 0.6, sheenColor: new Color('#f3e3cf'), sheenRoughness: 0.4
    }),
    pearlBlush: new MeshPhysicalMaterial({
      color: new Color('#dcc6b8'), roughness: 0.26, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.1,
      iridescence: 0.7, iridescenceIOR: 1.4, iridescenceThicknessRange: [260, 560]
    }),
    gold: new MeshPhysicalMaterial({
      color: new Color('#cfae80'), metalness: 1, roughness: 0.22, clearcoat: 0.4
    }),
    satin: new MeshPhysicalMaterial({
      color: new Color('#d9c4ab'), roughness: 0.32, metalness: 0.15,
      sheen: 1, sheenRoughness: 0.3, sheenColor: new Color('#fbeedd'),
      clearcoat: 0.25, clearcoatRoughness: 0.4, side: DoubleSide
    })
  };
}

/* ---------- satijnen lint: een band die langs een golvende curve beweegt ---------- */
class Ribbon {
  constructor(material, { length = 7, width = 0.9, segs = 180, across = 6, seed = 1 } = {}) {
    this.length = length; this.width = width; this.segs = segs; this.across = across; this.seed = seed;
    const count = (segs + 1) * across;
    this.positions = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const index = [];
    for (let i = 0; i <= segs; i++) {
      for (let j = 0; j < across; j++) {
        const k = i * across + j;
        uvs[k * 2] = i / segs; uvs[k * 2 + 1] = j / (across - 1);
        if (i < segs && j < across - 1) {
          const a = k, b = k + across, c = k + 1, d = k + across + 1;
          index.push(a, b, c, c, b, d);
        }
      }
    }
    this.geometry = new BufferGeometry();
    this.geometry.setAttribute('position', new BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
    this.geometry.setIndex(index);
    this.mesh = new Mesh(this.geometry, material);
    this.update(0);
  }
  update(t) {
    const { segs, across, length, width, seed, positions } = this;
    const p = new Vector3(), side = new Vector3();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = (u - 0.5) * length;
      // vloeiende golf + langzame beweging
      const y = Math.sin(u * 3.1 + t * 0.35 + seed) * 0.55 + Math.sin(u * 7.3 - t * 0.22) * 0.12;
      const z = Math.cos(u * 2.4 + t * 0.28 + seed * 2) * 0.7;
      // draaiing van het lint langs zijn lengte
      const twist = u * Math.PI * 1.35 + Math.sin(t * 0.3 + seed) * 0.6;
      side.set(0, Math.cos(twist), Math.sin(twist)).multiplyScalar(width * (0.55 + 0.45 * Math.sin(u * Math.PI)));
      p.set(x, y, z);
      for (let j = 0; j < across; j++) {
        const v = j / (across - 1) - 0.5;
        const k = (i * across + j) * 3;
        // kleine golving over de breedte: satijn valt niet vlak
        const ripple = Math.sin(v * Math.PI * 2 + u * 18 + t * 0.8) * 0.025;
        positions[k] = p.x + side.x * v;
        positions[k + 1] = p.y + side.y * v + ripple;
        positions[k + 2] = p.z + side.z * v;
      }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
  dispose() { this.geometry.dispose(); }
}

/* ---------- parels als één InstancedMesh ---------- */
class Pearls {
  constructor(material, list) {
    this.list = list; // [{x,y,z,r,speed,phase}]
    this.geometry = new SphereGeometry(1, 48, 32);
    this.mesh = new InstancedMesh(this.geometry, material, list.length);
    this.dummy = new Object3D();
    this.update(0);
  }
  update(t) {
    const d = this.dummy;
    this.list.forEach((p, i) => {
      d.position.set(p.x + Math.sin(t * p.speed * 0.7 + p.phase) * 0.06,
                     p.y + Math.sin(t * p.speed + p.phase) * 0.14,
                     p.z + Math.cos(t * p.speed * 0.8 + p.phase) * 0.08);
      d.scale.setScalar(p.r);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); }
}

/* deterministische 'random' zodat elke pagina dezelfde compositie houdt */
function rng(seed) {
  let s = Math.floor(seed * 9973) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* ---------- composities ---------- */
function buildComposition(kind, mats, seed) {
  const group = new Group();
  const parts = [];
  const r = rng(seed);

  if (kind === 'hero') {
    // De boogfoto staat in het midden (± 3,3 breed en 4,4 hoog): alles beweegt eromheen
    const ribbon = new Ribbon(mats.satin, { length: 7.2, width: 1.0, seed, across: 10 });
    ribbon.mesh.rotation.set(0.2, 0.1, 0.95);
    ribbon.mesh.position.set(0, 0, -1.2);
    group.add(ribbon.mesh); parts.push(ribbon);
    const list = [
      { x: -2.15, y: 1.55, z: 0.6, r: 0.26 }, { x: -2.35, y: -0.55, z: 0.2, r: 0.13 },
      { x: 2.05, y: 1.95, z: 0.3, r: 0.2 }, { x: 2.15, y: -1.25, z: 0.8, r: 0.3 },
      { x: 0.55, y: 2.6, z: -0.2, r: 0.13 }, { x: -0.95, y: -2.55, z: 0.4, r: 0.12 },
      { x: 1.25, y: -2.6, z: 0.5, r: 0.18 }
    ].map((p) => ({ ...p, speed: 0.5 + r() * 0.5, phase: r() * 6.28 }));
    const pearls = new Pearls(mats.pearl, list);
    group.add(pearls.mesh); parts.push(pearls);
    const blush = new Pearls(mats.pearlBlush, [
      { x: -1.95, y: -1.95, z: 0.9, r: 0.28, speed: 0.6, phase: 1 },
      { x: 2.3, y: 0.55, z: 0.5, r: 0.15, speed: 0.7, phase: 2.4 }
    ]);
    group.add(blush.mesh); parts.push(blush);
    const ring = new Mesh(new TorusGeometry(0.4, 0.045, 32, 160), mats.gold);
    ring.position.set(-2.25, 0.55, 1.0);
    group.add(ring); parts.push({ mesh: ring, update: (t) => { ring.rotation.set(1.1 + Math.sin(t * 0.3) * 0.25, t * 0.35, 0.4); ring.position.y = 0.55 + Math.sin(t * 0.6) * 0.12; }, dispose: () => ring.geometry.dispose() });
  }

  if (kind === 'page') {
    const ribbon = new Ribbon(mats.satin, { length: 4.6, width: 0.75, seed, across: 10 });
    ribbon.mesh.rotation.set(0.35, -0.2, 0.55);
    ribbon.mesh.position.set(0.1, 0, -1);
    group.add(ribbon.mesh); parts.push(ribbon);
    const list = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + r() * 0.5;
      const rad = 1.0 + r() * 0.7;
      list.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad * 0.8, z: (r() - 0.3) * 1.2, r: 0.09 + r() * 0.2, speed: 0.4 + r() * 0.6, phase: r() * 6.28 });
    }
    const pearls = new Pearls(mats.pearl, list);
    group.add(pearls.mesh); parts.push(pearls);
    const ring = new Mesh(new TorusGeometry(0.34, 0.038, 32, 160), mats.gold);
    ring.position.set(0, 0.15, 0.6);
    group.add(ring); parts.push({ mesh: ring, update: (t) => { ring.rotation.set(1.2 + Math.sin(t * 0.35) * 0.3, t * 0.3, 0.3); ring.position.y = 0.15 + Math.sin(t * 0.5) * 0.1; }, dispose: () => ring.geometry.dispose() });
  }

  if (kind === 'cta') {
    const list = [];
    for (let i = 0; i < 14; i++) {
      const left = i % 2 === 0;
      list.push({ x: (left ? -1 : 1) * (4.1 + r() * 2.2), y: (r() - 0.5) * 3.4, z: (r() - 0.5) * 1.8, r: 0.09 + r() * 0.3, speed: 0.4 + r() * 0.6, phase: r() * 6.28 });
    }
    const pearls = new Pearls(mats.pearl, list);
    group.add(pearls.mesh); parts.push(pearls);
    const ribbon = new Ribbon(mats.satin, { length: 16, width: 0.7, seed, segs: 240, across: 8 });
    ribbon.mesh.position.set(0, -1.9, -2.2);
    ribbon.mesh.rotation.set(0.2, 0, 0.05);
    group.add(ribbon.mesh); parts.push(ribbon);
  }
  return { group, parts };
}

/* ---------- één scène per canvas ---------- */
class Stage {
  constructor(canvas, shared) {
    this.canvas = canvas;
    this.kind = canvas.getAttribute('data-scene') || 'page';
    this.anchor = canvas.getAttribute('data-anchor') ? document.querySelector(canvas.getAttribute('data-anchor')) : null;
    const seed = parseFloat(canvas.getAttribute('data-seed') || '1.3');

    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.outputColorSpace = SRGBColorSpace;

    this.scene = new Scene();
    const pmrem = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envMap = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = 0.7;
    room.dispose(); pmrem.dispose();

    const key = new DirectionalLight(0xffeedd, 1.3);
    key.position.set(3, 4, 5);
    this.scene.add(key, new HemisphereLight(0xffffff, 0xe8dccd, 0.6));

    this.camera = new PerspectiveCamera(32, 1, 0.1, 100);
    this.camera.position.set(0, 0, 9);

    const { group, parts } = buildComposition(this.kind, shared.mats, seed);
    this.group = group; this.parts = parts;
    this.holder = new Group();
    this.holder.add(group);
    this.scene.add(this.holder);

    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.visible = false;
    this.timer = new Timer();
    this.timer.connect(document);
    this.elapsed = seed * 3;

    this.resize();
    this.render();
    canvas.classList.add('is-ready');
  }

  /* plaats de compositie: rond de anker-foto, rechts in de paginakop, of gecentreerd */
  layout(w, h) {
    const vFov = MathUtils.degToRad(this.camera.fov);
    const worldH = 2 * Math.tan(vFov / 2) * this.camera.position.z;
    const worldW = worldH * (w / h);
    const toWorldX = (px) => (px / w - 0.5) * worldW;
    const toWorldY = (py) => -(py / h - 0.5) * worldH;
    const small = SMALL();

    if (this.kind === 'hero' && this.anchor) {
      const cr = this.canvas.getBoundingClientRect();
      const ar = this.anchor.getBoundingClientRect();
      const cx = ar.left - cr.left + ar.width / 2, cy = ar.top - cr.top + ar.height / 2;
      this.holder.position.set(toWorldX(cx), toWorldY(cy), 0);
      const s = (ar.height / h) * worldH / 4.4;
      this.holder.scale.setScalar(Math.max(0.35, s));
    } else if (this.kind === 'page') {
      if (small) { this.holder.position.set(worldW * 0.3, worldH * 0.3, 0); this.holder.scale.setScalar(Math.min(0.55, worldW / 7)); }
      else { this.holder.position.set(worldW * 0.3, worldH * 0.04, 0); this.holder.scale.setScalar(Math.min(1.1, worldH / 5.2, worldW / 9)); }
    } else {
      this.holder.position.set(0, 0, 0);
      this.holder.scale.setScalar(Math.min(1.1, worldW / (small ? 11 : 14)));
    }
  }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, SMALL() ? 1.5 : 1.75);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.layout(w, h);
    if (REDUCED || !this.visible) this.render();
  }

  setPointer(nx, ny) { this.pointer.tx = nx; this.pointer.ty = ny; }

  tick() {
    this.timer.update();
    this.elapsed += Math.min(this.timer.getDelta(), 0.05);
    const t = this.elapsed;
    this.parts.forEach((p) => p.update && p.update(t));
    const pt = this.pointer;
    pt.x += (pt.tx - pt.x) * 0.04;
    pt.y += (pt.ty - pt.y) * 0.04;
    // scroll-parallax: hoe ver de canvas door het beeld is geschoven
    const rect = this.canvas.getBoundingClientRect();
    const prog = MathUtils.clamp((window.innerHeight - rect.top) / (window.innerHeight + rect.height), 0, 1);
    this.group.rotation.y = Math.sin(t * 0.12) * 0.12 + pt.x * 0.28 + (prog - 0.5) * 0.35;
    this.group.rotation.x = pt.y * 0.16 + (prog - 0.5) * -0.12;
    this.render();
  }

  render() { this.renderer.render(this.scene, this.camera); }

  dispose() {
    this.parts.forEach((p) => p.dispose && p.dispose());
    this.envMap.dispose();
    this.renderer.dispose();
  }
}

/* ---------- opstarten ---------- */
function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

const stages = new Map();
const shared = { mats: null };
let running = false;

function loop() {
  let any = false;
  stages.forEach((s) => { if (s.visible) { s.tick(); any = true; } });
  running = any && !document.hidden;
  if (running) requestAnimationFrame(loop);
}
function wake() { if (!running && !REDUCED) { running = true; requestAnimationFrame(loop); } }

function init(root) {
  if (!supportsWebGL()) return;
  const canvases = (root || document).querySelectorAll('canvas.scene-3d:not([data-3d-ready])');
  if (!canvases.length) return;
  if (!shared.mats) shared.mats = makeMaterials();

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const s = stages.get(en.target);
      if (!s) return;
      s.visible = en.isIntersecting;
      if (s.visible) { s.timer.reset && s.timer.reset(); wake(); }
    });
  }, { rootMargin: '120px 0px' });

  canvases.forEach((c) => {
    c.setAttribute('data-3d-ready', '');
    try {
      const s = new Stage(c, shared);
      stages.set(c, s);
      io.observe(c);
    } catch (e) { /* geen 3D: de CSS-achtergrond blijft staan */ }
  });
}

window.addEventListener('pointermove', (e) => {
  const nx = (e.clientX / window.innerWidth) * 2 - 1, ny = (e.clientY / window.innerHeight) * 2 - 1;
  stages.forEach((s) => s.setPointer(nx, ny));
}, { passive: true });

let rz;
window.addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => stages.forEach((s) => s.resize()), 120);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

window.TAOL3D = { init };
init(document);
