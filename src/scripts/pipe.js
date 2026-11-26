// The insulated pipe, built from its real layers (medium, pipe, two insulation shells, two mantle shells).
// Scroll drives one sequence: seen end-on (the section, inside the dial) → turned to three-quarter view →
// shells open → the solid model becomes a line drawing on paper with leader lines to each layer.
// Loaded after first paint; the SVG section in the dial stands in until then.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, LineSegments, LineBasicMaterial,
  EdgesGeometry, ExtrudeGeometry, BufferGeometry, Float32BufferAttribute, Shape, Path, Quaternion, Vector3, Color, PMREMGenerator,
  DirectionalLight, AmbientLight, ACESFilmicToneMapping, SRGBColorSpace, Object3D, CanvasTexture, RepeatWrapping,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// colour, metalness, roughness per layer and mode
const LOOK = {
  warm: { pipe: ["#5d646b", .75, .42], insul: ["#b8975a", 0, 1], mantle: ["#d3d9de", .95, .26], medium: "#ff5a3c" },
  cold: { pipe: ["#b9704a", .9, .32], insul: ["#1c1f23", 0, .72], mantle: ["#c4cbd1", .75, .42], medium: "#3d8fdc" },
  sound: { pipe: ["#383c3f", .45, .6], insul: ["#64655f", 0, .9], mantle: ["#cfc2a2", 0, 1], medium: "#20b4b6" },
};
const R = { medium: .42, pipe: .5, insul: 1.0, mantle: 1.05 };
const BACK = -3.2, LEN = { pipe: 6.4, insul: 5.0, mantle: 3.8 };
const INK = new Color("#0f1b23");

const ease = (x) => 1 - Math.pow(1 - x, 3);
const inOut = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const band = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

function ring(r0, r1, a0 = 0, a1 = Math.PI * 2) {
  const s = new Shape();
  if (a1 - a0 >= Math.PI * 2 - 1e-6) {
    s.absarc(0, 0, r1, 0, Math.PI * 2, false);
    if (r0 > 0) { const h = new Path(); h.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes.push(h); }
  } else {
    s.absarc(0, 0, r1, a0, a1, false);
    s.absarc(0, 0, r0, a1, a0, true);
    s.closePath();
  }
  return s;
}
function solid(shape, len) {
  const g = new ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 72 });
  g.translate(0, 0, BACK);
  return g;
}
// lines along the length where a cylinder's outline would be, for the drawing (EdgesGeometry skips smooth walls)
function axial(r, angles, len) {
  const v = [];
  for (const a of angles) v.push(Math.cos(a) * r, Math.sin(a) * r, BACK, Math.cos(a) * r, Math.sin(a) * r, BACK + len);
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(v, 3)); return g;
}

// small tiling textures drawn once on a canvas; light on average, so as colour maps they only add grain
function tex(kind) {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d"), rnd = (a, b) => a + Math.random() * (b - a);
  if (kind === "foam") {
    const d = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { const v = 150 + rnd(-38, 38); d.data.set([v, v, v, 255], i * 4); }
    x.putImageData(d, 0, 0);
  } else if (kind === "wool") {
    x.fillStyle = "#e4e4e4"; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 2200; i++) {
      const g = rnd(150, 255) | 0, a = rnd(0, Math.PI), l = rnd(4, 18), px = rnd(0, N), py = rnd(0, N);
      x.strokeStyle = `rgba(${g},${g},${g},${rnd(.25, .7)})`; x.lineWidth = rnd(.5, 1.4);
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + rnd(-4, 4), py + rnd(-4, 4), px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
  } else { // spangle: irregular crystal facets of slightly different greys
    x.fillStyle = "#d0d0d0"; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 260; i++) {
      const g = rnd(185, 245) | 0, cx = rnd(0, N), cy = rnd(0, N), r = rnd(8, 26), k = (rnd(5, 8)) | 0;
      x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath();
      for (let j = 0; j < k; j++) { const t = (j / k) * Math.PI * 2 + rnd(-.3, .3), rr = r * rnd(.6, 1.1); x[j ? "lineTo" : "moveTo"](cx + Math.cos(t) * rr, cy + Math.sin(t) * rr); }
      x.fill();
    }
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(1.6, 1.6); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export async function mountPipe(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 2 : 1.75));
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new AmbientLight(0xffffff, .35));
  const key = new DirectionalLight(0xffffff, 2.2); key.position.set(-4, 6, 8); scene.add(key);
  const rim = new DirectionalLight(0x9fe6e6, 1.2); rim.position.set(6, -2, -4); scene.add(rim);

  const camera = new PerspectiveCamera(20, 1, .1, 200);
  const tan = Math.tan((camera.fov * Math.PI) / 360);
  const model = new Group(); scene.add(model);

  const parts = {}, lineMats = [], solidMats = [];
  const lineMat = () => { const m = new LineBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false }); lineMats.push(m); return m; };
  const add = (name, geo, mat, angles, r, len) => {
    const g = new Group(); const mesh = new Mesh(geo, mat); g.add(mesh);
    const edges = new LineSegments(new EdgesGeometry(geo, 24), lineMat()); g.add(edges);
    if (angles) g.add(new LineSegments(axial(r, angles, len), lineMat()));
    model.add(g); parts[name] = g; return g;
  };
  const std = (k) => { const m = new MeshStandardMaterial({ color: LOOK.warm[k][0], metalness: LOOK.warm[k][1], roughness: LOOK.warm[k][2], transparent: true }); solidMats.push(m); return m; };
  const mats = { pipe: std("pipe"), insul: std("insul"), mantle: std("mantle"), medium: new MeshBasicMaterial({ color: LOOK.warm.medium, transparent: true }) };
  mats.insul.envMapIntensity = .35; // fibrous, not shiny: keep the room reflections off it

  // surfaces: mineral wool fibres, the orange peel of elastomer foam, the spangle of aluminium-zinc sheet
  const TEX = { wool: tex("wool"), foam: tex("foam"), spangle: tex("spangle") };
  const SURF = {
    warm: { insul: { map: TEX.wool, bump: TEX.wool, bs: 2 }, mantle: { map: TEX.spangle, bump: null, rough: TEX.spangle } },
    cold: { insul: { map: null, bump: TEX.foam, bs: .8 }, mantle: { map: null, bump: TEX.foam, bs: .25 } },
    sound: { insul: { map: TEX.wool, bump: TEX.wool, bs: 2 }, mantle: { map: TEX.wool, bump: TEX.wool, bs: 2.5 } },
  };
  const surface = (k) => {
    for (const part of ["insul", "mantle"]) {
      const s = SURF[k][part], m = mats[part];
      m.map = s.map; m.bumpMap = s.bump || null; m.bumpScale = s.bs || 1; m.roughnessMap = s.rough || null; m.needsUpdate = true;
    }
    for (const b of bands) b.visible = k === "warm"; // clamping bands on the sheet-metal mantle only
  };
  const bands = [];
  solidMats.push(mats.medium);

  const H = Math.PI / 2;
  add("medium", solid(ring(0, R.medium), LEN.pipe), mats.medium);
  add("pipe", solid(ring(R.medium, R.pipe), LEN.pipe), mats.pipe, [H, -H], R.pipe, LEN.pipe);
  add("insulTop", solid(ring(R.pipe, R.insul, 0, Math.PI), LEN.insul), mats.insul, [H], R.insul, LEN.insul);
  add("insulBot", solid(ring(R.pipe, R.insul, Math.PI, Math.PI * 2), LEN.insul), mats.insul, [-H], R.insul, LEN.insul);
  add("mantleTop", solid(ring(R.insul, R.mantle, 0, Math.PI), LEN.mantle), mats.mantle, [H], R.mantle, LEN.mantle);
  add("mantleBot", solid(ring(R.insul, R.mantle, Math.PI, Math.PI * 2), LEN.mantle), mats.mantle, [-H], R.mantle, LEN.mantle);

  // clamping bands (Spannbänder) around the mantle, carried by its two halves
  const bandMat = new MeshStandardMaterial({ color: "#8d949a", metalness: .9, roughness: .35, transparent: true }); solidMats.push(bandMat);
  for (const [name, a0] of [["mantleTop", 0], ["mantleBot", Math.PI]]) {
    for (const z of [.45, 1.85, 3.25]) {
      const g = solid(ring(R.mantle, R.mantle + .022, a0, a0 + Math.PI), .07); g.translate(0, 0, z);
      const band = new Mesh(g, bandMat); band.add(new LineSegments(new EdgesGeometry(g, 24), lineMat()));
      parts[name].add(band); bands.push(band);
    }
  }
  surface("warm");

  // where the leader lines start, carried by their parts so they follow the explosion
  const anchor = (part, x, y, z) => { const o = new Object3D(); o.position.set(x, y, z); parts[part].add(o); return o; };
  const anchors = {
    mantle: anchor("mantleTop", 0, R.mantle, -1.0),
    insul: anchor("insulTop", 0, R.insul, 1.2),
    pipe: anchor("pipe", 0, R.pipe, 2.5),
    medium: anchor("medium", 0, 0, BACK + LEN.pipe),
  };

  // end-on (identity) → three-quarter: the front end turns to the lower left, the pipe runs up to the right
  const q0 = new Quaternion();
  const q1 = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-.62, -.3, .72).normalize());
  q1.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -.35));
  const qTilt = new Quaternion(), qTmp = new Quaternion(), v = new Vector3();

  let W = 1, Hh = 1, look = "warm";
  const cur = { pipe: new Color(), insul: new Color(), mantle: new Color(), medium: new Color() };
  for (const k in cur) cur[k].set(k === "medium" ? LOOK.warm.medium : LOOK.warm[k][0]);
  const resize = () => {
    W = canvas.clientWidth; Hh = canvas.clientHeight;
    renderer.setSize(W, Hh, false);
    camera.aspect = W / Hh;
  };
  new ResizeObserver(resize).observe(canvas); resize();

  return {
    setMode(k) { look = k; surface(k); },
    /**
     * One frame. p: smoothed stage progress 0..1. dial: {cx, cy, r} of the section in the dial (css px).
     * tilt: {x, y} −1..1 from the pointer. Returns where the pipe sits, for the isotherms, and the projected anchors.
     */
    frame(p, dial, tilt, t) {
      const turn = inOut(band(p, .04, .34)), expl = ease(band(p, .26, .56)), lines = band(p, .54, .7);
      // camera distance: the mantle exactly fills the dial's section at the start, the whole pipe fits the screen later
      const d0 = (R.mantle * (Hh / 2)) / (dial.r * tan) + (BACK + LEN.mantle);
      const fit = Math.min(W, Hh * .9) * (W < 700 ? .98 : .7);
      const d1 = (7.2 * (Hh / 2)) / (fit * tan);
      const dist = d0 + (d1 - d0) * turn;
      camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0);
      // the model's centre on screen: the dial at first, then the middle of the stage (a little low on phones)
      const cx = dial.cx + (W * (W < 960 ? .5 : .62) - dial.cx) * turn;
      const cy = dial.cy + (Hh * (W < 960 ? .54 : .52) - dial.cy) * turn;
      camera.setViewOffset(W, Hh, W / 2 - cx, Hh / 2 - cy, W, Hh);
      camera.updateProjectionMatrix();

      // rotation: end-on → three-quarter, plus the pointer, plus a slow breath so it never looks frozen
      model.quaternion.slerpQuaternions(q0, q1, turn);
      const bx = tilt.x * .22 + Math.sin(t * .5) * .035, by = tilt.y * .16 + Math.cos(t * .4) * .03;
      qTilt.setFromAxisAngle(v.set(0, 1, 0), bx); qTmp.setFromAxisAngle(v.set(1, 0, 0), by); qTilt.multiply(qTmp);
      model.quaternion.premultiply(qTilt);

      // end-on, all layers end flush (a clean section); while it turns, the ends step back like a cutaway
      const step = inOut(band(p, .06, .3)), front = BACK + LEN.mantle;
      const zPipe = (front - (BACK + LEN.pipe)) * (1 - step), zIns = (front - (BACK + LEN.insul)) * (1 - step);
      parts.pipe.position.z = parts.medium.position.z = zPipe;
      // the shells open: mantle furthest, insulation half as far, both slide back a little along the pipe
      parts.mantleTop.position.set(0, 1.25 * expl, -.5 * expl); parts.mantleBot.position.set(0, -1.25 * expl, -.5 * expl);
      parts.insulTop.position.set(0, .55 * expl, zIns - .2 * expl); parts.insulBot.position.set(0, -.55 * expl, zIns - .2 * expl);
      parts.mantleTop.rotation.x = -.18 * expl; parts.mantleBot.rotation.x = .18 * expl;

      // colours follow the mode; solids fade out while the drawing fades in
      const L = LOOK[look];
      for (const k in cur) cur[k].lerp(new Color(k === "medium" ? L.medium : L[k][0]), .08);
      for (const k of ["pipe", "insul", "mantle"]) { mats[k].color.copy(cur[k]); mats[k].metalness += (L[k][1] - mats[k].metalness) * .08; mats[k].roughness += (L[k][2] - mats[k].roughness) * .08; }
      mats.medium.color.copy(cur.medium);
      const so = 1 - lines;
      for (const m of solidMats) { m.opacity = so; m.depthWrite = so > .98; m.visible = so > .01; }
      for (const m of lineMats) m.opacity = lines * .9;
      // the medium keeps its colour: it stays the one coloured thing on the drawing
      if (lines > .5) { mats.medium.visible = true; mats.medium.opacity = .85; }

      renderer.render(scene, camera);

      const out = { cx, cy, r: (R.mantle * (Hh / 2)) / ((dist - .6) * tan), anchors: {} };
      for (const k in anchors) {
        anchors[k].getWorldPosition(v); v.project(camera);
        out.anchors[k] = { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * Hh };
      }
      return out;
    },
  };
}
