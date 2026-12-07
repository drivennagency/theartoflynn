/* ==========================================================================
   The Art of Lynn: 3D-scènes met three.js
   Make-up in 3D: een lippenstift in een gouden huls, een poederkwast, een open
   poederdoos met spiegel, parels en gouden glitter, in rustige ivoor-, nude- en
   champagnetinten. Alles is met code gemodelleerd (geen 3D-bestanden nodig).

   Gebruik in de HTML:  <canvas class="scene-3d" data-scene="hero|page|cta"
                                [data-anchor=".selector"] [data-seed="1.4"] aria-hidden="true">
   - hero:  compositie rond het element uit data-anchor (de foto)
   - page:  compositie rechts in de paginakop
   - cta:   objecten aan weerszijden van de afsluitende call-to-action
   - error: "omgevallen make-uptas" op de 404-pagina

   Bron van assets/js/scene-3d.js. Opnieuw bouwen: zie src/package.json.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D,
  SphereGeometry, CylinderGeometry, LatheGeometry, CircleGeometry, BufferGeometry,
  BufferAttribute, Float32BufferAttribute, Points, PointsMaterial, CanvasTexture,
  Vector2, Color, MeshPhysicalMaterial, MeshStandardMaterial, DirectionalLight,
  HemisphereLight, PMREMGenerator, ACESFilmicToneMapping, SRGBColorSpace,
  DoubleSide, AdditiveBlending, NormalBlending, MathUtils, Timer
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = () => window.innerWidth < 768;

/* ---------- materialen (gedeeld tussen scènes) ---------- */
function makeMaterials() {
  return {
    pearl: new MeshPhysicalMaterial({
      color: new Color('#ece1d4'), roughness: 0.22, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.1,
      iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [300, 720],
      sheen: 0.6, sheenColor: new Color('#f3e3cf'), sheenRoughness: 0.4
    }),
    gold: new MeshPhysicalMaterial({ color: new Color('#d2b183'), metalness: 1, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.1 }),
    goldBrushed: new MeshPhysicalMaterial({ color: new Color('#c9a777'), metalness: 1, roughness: 0.36 }),
    lacquer: new MeshPhysicalMaterial({ color: new Color('#3a2c24'), roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    bristle: new MeshPhysicalMaterial({
      color: new Color('#ffffff'), vertexColors: true, roughness: 0.92, metalness: 0,
      sheen: 1, sheenColor: new Color('#fff4e8'), sheenRoughness: 0.55
    }),
    lipstick: new MeshPhysicalMaterial({ color: new Color('#a8665a'), roughness: 0.38, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.28, sheen: 0.3, sheenColor: new Color('#f0b9a8') }),
    powder: new MeshStandardMaterial({ color: new Color('#e4c6ae'), roughness: 1, metalness: 0 }),
    blush: new MeshStandardMaterial({ color: new Color('#d9a493'), roughness: 1, metalness: 0 }),
    mirror: new MeshPhysicalMaterial({ color: new Color('#f7f0ea'), metalness: 1, roughness: 0.1, emissive: new Color('#f1e2d6'), emissiveIntensity: 0.62 })
  };
}

const lathe = (pts, segs = 72) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), segs);

/* ---------- lippenstift: gouden huls + schuin afgesneden stift ---------- */
function makeLipstick(m) {
  const g = new Group();
  const caseGeo = lathe([[0, 0], [0.3, 0], [0.33, 0.025], [0.335, 0.06], [0.335, 0.86], [0.32, 0.9], [0.3, 0.92], [0, 0.92]]);
  const band = lathe([[0.338, 0.6], [0.345, 0.62], [0.345, 0.66], [0.338, 0.68]]);
  const sleeve = lathe([[0.27, 0.9], [0.275, 0.92], [0.275, 1.24], [0.26, 1.26], [0, 1.26]]);
  // stift: cilinder met een schuine snede (de klassieke 'bullet'-vorm)
  const bullet = new CylinderGeometry(0.215, 0.225, 0.8, 64, 24);
  const p = bullet.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const lim = 0.12 + 0.28 * (x / 0.225);
    if (y > lim) p.setY(i, lim + (y - lim) * 0.02);
  }
  bullet.computeVertexNormals();
  bullet.translate(0, 1.26 + 0.4, 0);
  g.add(new Mesh(caseGeo, m.gold), new Mesh(band, m.goldBrushed), new Mesh(sleeve, m.goldBrushed), new Mesh(bullet, m.lipstick));
  g.children.forEach((c) => c.position.y -= 0.95);
  return { obj: g, geos: [caseGeo, band, sleeve, bullet] };
}

/* ---------- poederkwast: gelakte steel, gouden huls, zachte haren (kleurverloop) ---------- */
function makeBrush(m) {
  const g = new Group();
  const handle = lathe([[0, 0], [0.05, 0.005], [0.068, 0.05], [0.078, 0.4], [0.098, 1.0], [0.118, 1.5], [0.124, 1.62]]);
  const ferrule = lathe([[0.122, 1.6], [0.134, 1.62], [0.138, 1.78], [0.146, 1.8], [0.146, 1.84], [0.15, 1.86], [0.16, 2.16], [0.152, 2.2], [0, 2.2]]);
  const hair = lathe([[0.148, 2.16], [0.19, 2.3], [0.25, 2.5], [0.295, 2.72], [0.305, 2.86], [0.285, 3.0], [0.23, 3.13], [0.14, 3.23], [0.05, 3.28], [0, 3.29]], 72);
  const pos = hair.attributes.position, cols = [];
  const base = new Color('#f1e6da'), tip = new Color('#8f6e5c'), c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const k = MathUtils.smoothstep(pos.getY(i), 2.45, 3.25);
    c.copy(base).lerp(tip, k);
    cols.push(c.r, c.g, c.b);
  }
  hair.setAttribute('color', new Float32BufferAttribute(cols, 3));
  g.add(new Mesh(handle, m.lacquer), new Mesh(ferrule, m.gold), new Mesh(hair, m.bristle));
  g.children.forEach((ch) => ch.position.y -= 1.65);
  return { obj: g, geos: [handle, ferrule, hair] };
}

/* ---------- poederdoos: open, met spiegel in het deksel ---------- */
function makeCompact(m, tint = 'powder') {
  const g = new Group();
  const shell = lathe([[0, 0], [0.84, 0], [0.9, 0.025], [0.925, 0.07], [0.915, 0.13], [0.88, 0.165], [0.82, 0.17], [0.8, 0.14], [0, 0.14]]);
  const pan = new CylinderGeometry(0.78, 0.78, 0.02, 72);
  pan.translate(0, 0.14, 0);
  const base = new Group();
  base.add(new Mesh(shell, m.gold), new Mesh(pan, m[tint]));
  const pivot = new Group();
  pivot.position.set(0, 0.17, -0.9);
  const lid = new Group();
  lid.position.set(0, 0, 0.9);
  const lidShell = shell.clone();
  lidShell.scale(1, -0.75, 1);
  const mirror = new CircleGeometry(0.76, 72);
  mirror.rotateX(Math.PI / 2);
  mirror.translate(0, -0.105, 0);
  const lidMesh = new Mesh(lidShell, m.gold);
  lidMesh.position.y = 0.13;
  const mirrorMesh = new Mesh(mirror, m.mirror);
  mirrorMesh.position.y = 0.13;
  lid.add(lidMesh, mirrorMesh);
  pivot.add(lid);
  g.add(base, pivot);
  g.position.y = -0.1;
  const holder = new Group();
  holder.add(g);
  return { obj: holder, geos: [shell, pan, lidShell, mirror], lid: pivot };
}

/* ---------- glitter: kleine gouden puntjes die langzaam opstijgen ---------- */
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
class Glitter {
  constructor(r, { count = 60, w = 7, h = 5, d = 2, color = '#c7a271', size = 0.06, dark = false } = {}) {
    this.h = h;
    const pos = new Float32Array(count * 3);
    this.speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * w; pos[i * 3 + 1] = (r() - 0.5) * h; pos[i * 3 + 2] = (r() - 0.5) * d;
      this.speed[i] = 0.05 + r() * 0.12;
    }
    this.geometry = new BufferGeometry();
    this.geometry.setAttribute('position', new BufferAttribute(pos, 3));
    this.tex = dotTexture();
    this.material = new PointsMaterial({
      color: new Color(color), size, map: this.tex, transparent: true, depthWrite: false,
      opacity: 0.9, blending: dark ? AdditiveBlending : NormalBlending, sizeAttenuation: true
    });
    this.mesh = new Points(this.geometry, this.material);
    this.last = 0;
  }
  update(t) {
    const dt = Math.min(Math.max(t - this.last, 0), 0.05); this.last = t;
    const p = this.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) + this.speed[i] * dt;
      if (y > this.h / 2) y = -this.h / 2;
      p.setY(i, y);
    }
    p.needsUpdate = true;
    this.material.opacity = 0.7 + Math.sin(t * 1.3) * 0.2;
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); this.tex.dispose(); }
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
const easeOutBack = (x) => { const c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/* plaatst een object met een eigen zweef- en draaibeweging en een kleine entree */
function place(group, parts, made, o, r) {
  const outer = new Group();
  outer.position.set(o.x, o.y, o.z || 0);
  outer.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
  const inner = new Group();
  inner.add(made.obj);
  outer.add(inner);
  group.add(outer);
  const s = o.s || 1, phase = r() * 6.28, delay = o.delay || 0, spin = o.spin || 0;
  parts.push({
    update(t, life) {
      const k = MathUtils.clamp((life - delay) / 1.4, 0, 1);
      inner.scale.setScalar(s * (k <= 0 ? 0.0001 : easeOutBack(k)));
      inner.position.y = Math.sin(t * 0.55 + phase) * 0.12;
      inner.rotation.z = Math.sin(t * 0.4 + phase) * 0.06;
      if (spin) made.obj.rotation.y = t * spin + phase;
      else made.obj.rotation.y = Math.sin(t * 0.3 + phase) * 0.35;
      if (made.lid) made.lid.rotation.x = -1.82 + Math.sin(t * 0.5 + phase) * 0.06;
    },
    dispose() { made.geos.forEach((g) => g.dispose()); }
  });
}

function addPearls(group, parts, list, mat, r) {
  const pearls = new Pearls(mat, list.map(([x, y, z, rad]) => ({ x, y, z, r: rad, speed: 0.4 + r() * 0.6, phase: r() * 6.28 })));
  group.add(pearls.mesh); parts.push(pearls);
}

function buildComposition(kind, m, seed, dark, view) {
  const sm = SMALL();
  const aspect = (view && view.aspect) || 1;
  const group = new Group();
  const parts = [];
  const r = rng(seed);
  const add = (fn, o) => place(group, parts, fn(m, o.tint), o, r);
  const glitter = (opts) => { const gl = new Glitter(r, { dark, ...opts }); group.add(gl.mesh); parts.push(gl); };

  if (kind === 'hero') {
    // De foto staat in het midden (± 3,3 breed en 4,4 hoog): de objecten liggen rond de randen
    if (sm) {
      // mobiel: de canvas ligt vóór de foto; de objecten liggen als een flatlay op de hoeken
      add(makeCompact, { x: -1.5, y: 2.05, z: 0.6, rx: 0.62, ry: 0.45, rz: 0.15, s: 0.48, delay: 0.3 });
      add(makeLipstick, { x: 1.5, y: -1.9, z: 1.0, rz: -0.25, rx: 0.12, s: 0.55, spin: 0.35, delay: 0.5 });
      add(makeBrush, { x: -1.35, y: -2.05, z: 0.9, rz: 1.05, rx: 0.15, s: 0.55, delay: 0.7 });
      addPearls(group, parts, [[1.55, 2.2, 0.6, 0.16], [1.2, 2.45, 0.4, 0.1], [1.85, 1.9, 0.5, 0.08], [-1.75, -1.25, 0.8, 0.12]], m.pearl, r);
      glitter({ count: 40, w: 4.4, h: 5.4, d: 2.5, size: 0.05 });
    } else {
      add(makeCompact, { x: -1.9, y: 1.72, z: 0.6, rx: 0.62, ry: 0.45, rz: 0.1, s: 0.58, delay: 0.3 });
      add(makeBrush, { x: 0.85, y: 2.2, z: 0.9, rz: -1.22, rx: 0.15, s: 0.72, delay: 0.5 });
      add(makeLipstick, { x: 1.2, y: -2.2, z: 1.0, rz: 0.2, rx: 0.12, s: 0.64, spin: 0.35, delay: 0.7 });
      addPearls(group, parts, [[-2.3, -0.3, 0.4, 0.17], [-1.95, -2.25, 0.8, 0.24], [0.35, 2.6, -0.3, 0.12], [1.15, -2.6, 0.5, 0.13], [2.45, 0.15, 0.2, 0.11], [-0.85, -2.65, 0.3, 0.09]], m.pearl, r);
      glitter({ count: 70, w: 7, h: 5.4, d: 2.5, size: 0.055 });
    }
  }

  if (kind === 'page') {
    const flip = Math.floor(seed * 10) % 2 ? -1 : 1;
    add(makeLipstick, { x: -0.95 * flip, y: -0.15, z: 0.4, rz: 0.2 * flip, rx: 0.1, s: 1, spin: 0.3, delay: 0.2 });
    add(makeBrush, { x: 0.7 * flip, y: 0.2, z: -0.3, rz: -0.72 * flip, rx: 0.12, s: 1, delay: 0.35 });
    add(makeCompact, { x: 0.25 * flip, y: -1.35, z: 0.9, rx: 0.78, ry: 0.3 * flip, s: 0.55, delay: 0.5, tint: seed > 5 ? 'blush' : 'powder' });
    addPearls(group, parts, [[-1.7 * flip, 1.1, 0, 0.16], [1.6 * flip, -0.9, 0.5, 0.2], [-0.2, 1.75, -0.6, 0.11], [-1.5 * flip, -1.4, 0.6, 0.12]], m.pearl, r);
    glitter({ count: 45, w: 5, h: 4.4, d: 2, size: 0.05 });
  }

  if (kind === 'cta' && sm) {
    // mobiel: een strook boven en onder de tekst (de holder schaalt naar 9 eenheden breed)
    const top = 4.5 * aspect - 1.55, bot = -(4.5 * aspect - 1.25);
    add(makeLipstick, { x: -2.3, y: top, z: 0.2, rz: 0.5, rx: 0.1, s: 0.95, spin: 0.3, delay: 0.1 });
    add(makeCompact, { x: 2.2, y: top + 0.1, z: -0.2, rx: 0.7, ry: -0.4, s: 0.75, delay: 0.3 });
    add(makeBrush, { x: 0.3, y: bot, z: 0.2, rz: -1.4, rx: 0.12, s: 0.95, delay: 0.2 });
    addPearls(group, parts, [[0, top + 0.4, 0.3, 0.2], [-0.6, top - 0.5, 0.2, 0.12], [-2.9, bot + 0.2, 0.5, 0.22], [2.9, bot - 0.1, 0.4, 0.16], [3.5, bot + 0.5, 0, 0.1]], m.pearl, r);
    glitter({ count: 60, w: 9, h: 9 * aspect, d: 2, size: 0.06 });
  }

  if (kind === 'cta' && !sm) {
    add(makeLipstick, { x: -5.0, y: -0.35, z: 0, rz: 0.38, rx: 0.1, s: 1, spin: 0.3, delay: 0.1 });
    add(makeCompact, { x: -6.1, y: 1.0, z: -0.6, rx: 0.65, ry: 0.5, s: 0.7, delay: 0.3 });
    add(makeBrush, { x: 5.2, y: 0.15, z: 0.2, rz: -0.95, rx: 0.12, s: 1.05, delay: 0.2 });
    addPearls(group, parts, [[-4.1, 1.6, 0.3, 0.15], [-6.0, -1.5, 0.5, 0.22], [4.3, -1.5, 0.6, 0.2], [6.4, 1.3, -0.2, 0.14], [3.9, 1.7, 0, 0.1], [6.8, -0.6, 0.4, 0.11]], m.pearl, r);
    glitter({ count: 80, w: 16, h: 4.5, d: 2, size: 0.05 });
  }

  if (kind === 'error') {
    // een omgevallen make-uptas: alles ligt een beetje verspreid rond de 404 (op mobiel boven en onder de tekst)
    const sm = SMALL();
    add(makeLipstick, sm ? { x: -1.6, y: -6.6, z: 0.4, rz: 1.25, rx: 0.3, s: 1.5, delay: 0.1 } : { x: -3.6, y: -1.4, z: 0.4, rz: 1.25, rx: 0.3, s: 1, delay: 0.1 });
    add(makeBrush, sm ? { x: 1.8, y: 6.4, z: 0, rz: -1.1, rx: 0.2, s: 1.5, delay: 0.25 } : { x: 3.7, y: 1.2, z: 0, rz: -1.1, rx: 0.2, s: 1.1, delay: 0.25 });
    add(makeCompact, sm ? { x: -2.4, y: 6.6, z: -0.4, rx: 0.7, ry: 0.6, s: 1.1, delay: 0.4, tint: 'blush' } : { x: -3.9, y: 1.5, z: -0.4, rx: 0.7, ry: 0.6, s: 0.75, delay: 0.4, tint: 'blush' });
    addPearls(group, parts, sm
      ? [[2.3, -6.2, 0.5, 0.3], [3.2, -7.2, 0.2, 0.2], [0.6, -7.6, 0.7, 0.22], [-3.4, 5.4, -0.4, 0.18], [3.6, 7.8, 0.3, 0.16]]
      : [[3.2, -1.6, 0.5, 0.2], [4.3, -0.9, 0.2, 0.13], [-2.6, -2.1, 0.7, 0.16], [2.6, 2.3, -0.4, 0.12], [-4.6, 0.1, 0.3, 0.12]], m.pearl, r);
    glitter(sm ? { count: 90, w: 9, h: 18, d: 2, size: 0.09, color: '#e6c79a' } : { count: 90, w: 11, h: 6, d: 2, size: 0.05, color: '#e6c79a' });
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

    const dark = !!canvas.closest('.section--dark, .section--deep');
    const view = { aspect: (canvas.clientHeight || 1) / (canvas.clientWidth || 1) };
    const { group, parts } = buildComposition(this.kind, shared.mats, seed, dark, view);
    this.group = group; this.parts = parts;
    this.holder = new Group();
    this.holder.add(group);
    this.scene.add(this.holder);

    this.pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    this.visible = false;
    this.timer = new Timer();
    this.timer.connect(document);
    this.elapsed = seed * 3;
    this.life = 0;

    this.parts.forEach((p) => p.update && p.update(this.elapsed, REDUCED ? 99 : 0));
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
      if (small) {
        // mobiel: een kleine compositie in de vrije strook boven de tekst, rechts
        const px = h / worldH;                         // pixels per wereld-eenheid
        this.holder.position.set(toWorldX(w * 0.7), toWorldY(Math.min(118, h * 0.2)), 0);
        this.holder.scale.setScalar(Math.min(150, w * 0.4) / 4 / px);
      }
      else { this.holder.position.set(worldW * 0.3, worldH * 0.04, 0); this.holder.scale.setScalar(Math.min(1.1, worldH / 5.2, worldW / 9)); }
    } else if (this.kind === 'error') {
      this.holder.position.set(0, small ? -worldH * 0.05 : 0, 0);
      this.holder.scale.setScalar(Math.min(1.1, worldW / (small ? 9.5 : 11.5)));
    } else {
      this.holder.position.set(0, 0, 0);
      this.holder.scale.setScalar(small ? worldW / 9 : Math.min(1.1, worldW / 14));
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
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.elapsed += dt; this.life += dt;
    const t = this.elapsed;
    this.parts.forEach((p) => p.update && p.update(t, this.life));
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
