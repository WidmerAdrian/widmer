// The explanation, live: the sector's real build in WebGL, its surfaces baked in Blender (scripts/bake-textures.py),
// inside the heat field of iso.js. Scroll drives one sequence:
//   the bare pipe seen end on, its heat spreading far → the insulation closes from above and below, the jacket from
//   the sides, the field pulls in → the pipe turns into a three-quarter cut while the layers step back → the shells
//   part a little and every layer gets its name.
// Loaded once the scene comes near; renders only while it is on screen.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, BufferGeometry, Float32BufferAttribute,
  Quaternion, Vector3, Color, PMREMGenerator, DirectionalLight, AmbientLight, ACESFilmicToneMapping, SRGBColorSpace,
  NoColorSpace, Object3D, TextureLoader, CanvasTexture, RepeatWrapping, DoubleSide, Points, PointsMaterial, BufferAttribute,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mountIso } from "./iso.js";

// sizes as in the Blender bake: radius, or half width and half height for the duct
// real proportions, see scripts/bake-textures.py
const BUILDS = {
  waerme: { size: { medium: .351, pipe: .375, insul: 1.03, mantle: 1.05 }, kind: { pipe: "steel", insul: "wool", mantle: "aluman" } },
  kaelte: { size: { medium: .40, pipe: .437, insul: 1.03, mantle: 1.05 }, kind: { pipe: "copper", insul: "elastomer", mantle: "pvc" } },
  // waste water runs down a stack as a film on the wall, the core stays air
  schall: { size: { medium: .807, pipe: .875, insul: 1.018, mantle: 1.05 }, film: .1, kind: { pipe: "pp", insul: "elastomer", mantle: "heavy" } },
  lueftung: { size: { medium: [1.04, .61], pipe: [1.10, .67], insul: [1.45, 1.02], mantle: [1.48, 1.05] }, kind: { pipe: "galv", insul: "wool", mantle: "aluman" } },
};
const SURF = { steel: [.95, .36], copper: [1, .27], galv: [1, .33], wool: [0, .95], elastomer: [0, .62], heavy: [0, .38], aluman: [1, .3], pvc: [0, .38], pp: [0, .45] };
// keep LEN in step with scripts/bake-textures.py: the maps cover exactly these lengths
const LEN = { pipe: 6.4, insul: 5.0, mantle: 3.8 }, BACK = -3.2;
const FRONT = { pipe: BACK + LEN.pipe, insul: BACK + LEN.insul, mantle: BACK + LEN.mantle };
const TAU = Math.PI * 2, N = 160;

const clamp = (x) => Math.min(1, Math.max(0, x));
export const band = (p, a, b) => clamp((p - a) / (b - a));
const out3 = (x) => 1 - Math.pow(1 - x, 3);
const inOut = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;

// a point of the outline at angle a: on the circle, or where the ray meets the duct's rectangle
const point = (s, a) => {
  const c = Math.cos(a), n = Math.sin(a);
  if (typeof s === "number") return [c * s, n * s];
  const k = Math.min(Math.abs(c) > 1e-9 ? s[0] / Math.abs(c) : 1e9, Math.abs(n) > 1e-9 ? s[1] / Math.abs(n) : 1e9);
  return [c * k, n * k];
};
const outward = (s, a) => {
  const p = point(s, a - 1e-3), q = point(s, a + 1e-3), tx = q[0] - p[0], ty = q[1] - p[1], l = Math.hypot(tx, ty);
  return [ty / l, -tx / l];
};
// u round the outline by arc length from angle 0, as the bake lays it out
function arcU(s) {
  if (typeof s === "number") return (a) => a / TAU;
  const M = 1024, cum = [0];
  for (let i = 0; i < M; i++) { const p = point(s, (i / M) * TAU), q = point(s, ((i + 1) / M) * TAU); cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  return (a) => { a = ((a % TAU) + TAU) % TAU; const f = (a / TAU) * M, i = Math.min(M - 1, Math.max(0, Math.floor(f))); return lerp(cum[i], cum[i + 1], f - i) / cum[M]; };
}

/** A hollow layer: outline s0 inside, s1 outside, from angle a0 to a1, length len from z0. Triangles face their normals. */
function layer(s0, s1, a0, a1, len, z0) {
  const pos = [], nor = [], uv = [];
  const tri = (v, n, t) => {
    const [a, b, c] = v, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const fx = e1[1] * e2[2] - e1[2] * e2[1], fy = e1[2] * e2[0] - e1[0] * e2[2], fz = e1[0] * e2[1] - e1[1] * e2[0];
    const order = fx * n[0][0] + fy * n[0][1] + fz * n[0][2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) { pos.push(...v[i]); nor.push(...n[i]); uv.push(...t[i]); }
  };
  const quad = (v, n, t) => { tri([v[0], v[1], v[2]], [n[0], n[1], n[2]], [t[0], t[1], t[2]]); tri([v[0], v[2], v[3]], [n[0], n[2], n[3]], [t[0], t[2], t[3]]); };
  const steps = Math.max(2, Math.round((N * (a1 - a0)) / TAU)), z1 = z0 + len;
  const U1 = arcU(s1), U0 = arcU(s0), full = a1 - a0 > TAU - 1e-6;
  const cap = (p) => [p[0] * .22 + .5, p[1] * .22 + .5];
  for (let i = 0; i < steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps, b = a0 + ((a1 - a0) * (i + 1)) / steps;
    const o1 = point(s1, a), o2 = point(s1, b), n1 = outward(s1, a), n2 = outward(s1, b);
    const i1 = point(s0, a), i2 = point(s0, b), m1 = outward(s0, a), m2 = outward(s0, b);
    const ua = U1(a), ub = U1(b) || 1; // the last step closes at u = 1
    // outer wall
    quad([[...o1, z0], [...o2, z0], [...o2, z1], [...o1, z1]], [[...n1, 0], [...n2, 0], [...n2, 0], [...n1, 0]], [[ua, 0], [ub < ua ? 1 : ub, 0], [ub < ua ? 1 : ub, 1], [ua, 1]]);
    // inner wall, facing in
    const va = U0(a), vb = U0(b) < va ? 1 : U0(b);
    quad([[...i1, z0], [...i2, z0], [...i2, z1], [...i1, z1]], [[-m1[0], -m1[1], 0], [-m2[0], -m2[1], 0], [-m2[0], -m2[1], 0], [-m1[0], -m1[1], 0]], [[va, 0], [vb, 0], [vb, 1], [va, 1]]);
    // the cut faces at both ends
    for (const [z, nz] of [[z1, 1], [z0, -1]]) quad([[...i1, z], [...i2, z], [...o2, z], [...o1, z]], [[0, 0, nz], [0, 0, nz], [0, 0, nz], [0, 0, nz]], [cap(i1), cap(i2), cap(o2), cap(o1)]);
  }
  if (!full) for (const [a, sgn] of [[a0, -1], [a1, 1]]) { // the long cut faces of a half shell
    const i = point(s0, a), o = point(s1, a), n = [-Math.sin(a) * sgn, Math.cos(a) * sgn, 0];
    const d = Math.hypot(o[0] - i[0], o[1] - i[1]);
    quad([[...i, z0], [...o, z0], [...o, z1], [...i, z1]], [n, n, n, n], [[0, 0], [d * .3, 0], [d * .3, 1], [0, 1]]);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

// soft streaks for the medium: it flows instead of sitting there as a solid plug
// soft points round the pipe face: rising motes of heat, or drops that form under a cold pipe and fall
function specks(n, r, up, color, z) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#fff"); g.addColorStop(.35, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), life = new Float32Array(n), seed = new Float32Array(n);
  const tint = new Color(color).lerp(new Color("#ffffff"), up ? .45 : .35);
  const spawn = (i, fresh) => {
    const a = up ? Math.PI * (.1 + .8 * Math.random()) : -Math.PI / 2 + (Math.random() - .5) * .9;
    pos[i * 3] = Math.cos(a) * r * 1.04; pos[i * 3 + 1] = Math.sin(a) * r * 1.04; pos[i * 3 + 2] = z + Math.random() * .05;
    life[i] = fresh ? Math.random() : 0; seed[i] = Math.random();
  };
  for (let i = 0; i < n; i++) spawn(i, true);
  const geo = new BufferGeometry();
  // BufferAttribute (not Float32BufferAttribute, which copies) so the arrays written below are the ones drawn
  geo.setAttribute("position", new BufferAttribute(pos, 3)); geo.setAttribute("color", new BufferAttribute(col, 4)); // rgba: each speck fades on its own
  // three sizes points without the field of view: / tan brings them to world size for this narrow lens
  const mat = new PointsMaterial({ size: (up ? r * .13 : r * .22) / Math.tan((22 * Math.PI) / 360), map: new CanvasTexture(c), vertexColors: true, transparent: true,
    depthWrite: false, toneMapped: false });
  const points = new Points(geo, mat); points.frustumCulled = false;
  const span = up ? 2.6 : 1.8;
  return { points, step(dt, alpha) {
    points.visible = alpha > .01;
    if (!points.visible) return;
    for (let i = 0; i < n; i++) {
      life[i] += dt / span / (.7 + seed[i] * .6);
      if (life[i] >= 1) spawn(i, false);
      const l = life[i], k = i * 3, q = i * 4;
      if (up) { pos[k + 1] += dt * r * (.5 + seed[i] * .5); pos[k] += Math.sin(l * 6 + seed[i] * 9) * dt * r * .12; }
      else if (l > .45) pos[k + 1] -= dt * r * 9 * (l - .45); // the drop hangs, grows, lets go
      const f = Math.sin(Math.PI * Math.min(1, l * (up ? 1 : 1.15))) * alpha * (up ? .7 : .9);
      col[q] = tint.r; col[q + 1] = tint.g; col[q + 2] = tint.b; col[q + 3] = f;
    }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  } };
}

function flow() {
  const c = document.createElement("canvas"); c.width = 64; c.height = 256;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 70; i++) {
    const px = Math.random() * 64, py = Math.random() * 256, l = 30 + Math.random() * 90;
    const g = x.createLinearGradient(0, py, 0, py + l); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.5, `rgba(0,0,0,${.08 + Math.random() * .16})`); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(px, py, 1 + Math.random() * 3, l);
    if (py + l > 256) x.fillRect(px, py - 256, 3, l); // wrap, so the streaks tile along the length
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.repeat.set(2, 2);
  return t;
}

export function mountScene(section) {
  const pin = section.querySelector(".scene-pin"), canvas = section.querySelector(".scene-gl");
  const slug = section.dataset.slug, B = BUILDS[slug], box = typeof B.size.pipe !== "number";
  const accent = getComputedStyle(section).getPropertyValue("--accent").trim() || "#eb5b56";
  const field = +section.dataset.field;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
  catch { section.classList.add("no-gl", "done"); return; }
  renderer.setClearColor(0, 0);
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = .92; renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new AmbientLight(0xffffff, .12));
  const key = new DirectionalLight(0xffffff, 1.5); key.position.set(-4, 6, 8); scene.add(key);
  const rim = new DirectionalLight(new Color(accent).lerp(new Color("#ffffff"), .5), 1.1); rim.position.set(6, -2, -4); scene.add(rim);
  const camera = new PerspectiveCamera(22, 1, .1, 200), tan = Math.tan((camera.fov * Math.PI) / 360);
  const model = new Group(); scene.add(model);

  // surfaces: baked colour and normal per layer
  const loader = new TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const map = (k, s) => {
    const t = loader.load(`assets/tex/${slug}-${k}-${s}.webp`, () => (dirty = true));
    t.colorSpace = s === "c" ? SRGBColorSpace : NoColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = RepeatWrapping;
    return t;
  };
  const mat = (k) => {
    const [metal, rough] = SURF[B.kind[k]];
    // fibrous wool reads pale under the studio light: a warm tint brings back its ochre
    return new MeshStandardMaterial({ map: map(k, "c"), normalMap: map(k, "n"), color: B.kind[k] === "wool" ? "#d9c29a" : "#ffffff",
      metalness: metal, roughness: rough, envMapIntensity: metal > .5 ? .9 : .3 });
  };
  const M = { pipe: mat("pipe"), insul: mat("insul"), mantle: mat("mantle") };
  const streaks = flow();
  // the medium keeps its exact sector colour (no tone mapping); it glows a little and flows
  const medium = new MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: box ? .3 : .7, map: streaks, roughness: .25, metalness: 0,
    transparent: true, opacity: box ? .26 : .82, depthWrite: false, side: DoubleSide, toneMapped: false });

  const S = B.size, tiny = box ? [.001, .001] : .001;
  const parts = {};
  const add = (name, geo, m) => { const g = new Group(); g.add(new Mesh(geo, m)); model.add(g); parts[name] = g; return g; };
  add("medium", layer(B.film ? S.medium * (1 - B.film) : tiny, box ? [S.medium[0] * .995, S.medium[1] * .995] : S.medium * .995, 0, TAU, LEN.pipe - .01, BACK), medium).renderOrder = 2;
  add("pipe", layer(S.medium, S.pipe, 0, TAU, LEN.pipe, BACK), M.pipe);
  // insulation splits top and bottom, the jacket left and right
  add("insulTop", layer(S.pipe, S.insul, 0, Math.PI, LEN.insul, BACK), M.insul);
  add("insulBot", layer(S.pipe, S.insul, Math.PI, TAU, LEN.insul, BACK), M.insul);
  add("mantleR", layer(S.insul, S.mantle, -Math.PI / 2, Math.PI / 2, LEN.mantle, BACK), M.mantle);
  add("mantleL", layer(S.insul, S.mantle, Math.PI / 2, Math.PI * 1.5, LEN.mantle, BACK), M.mantle);

  // end on (identity) → three-quarter: the front end turns to the lower left, the pipe runs up to the right
  const q0 = new Quaternion();
  const q1 = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-.62, -.3, .72).normalize());
  q1.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -.35));
  const qTilt = new Quaternion(), qTmp = new Quaternion(), v = new Vector3();

  // where the names point: on the side that faces the camera in the cut
  const view = new Vector3(0, 0, 1).applyQuaternion(q1.clone().invert()), th = Math.atan2(view.y, view.x);
  const pin3 = (s, a, z) => { const [x, y] = point(s, a); return [x, y, z]; };
  const anchor = (part, p) => { const o = new Object3D(); o.position.set(...p); parts[part].add(o); return o; };
  const side = (a, top, bottom) => (Math.sin(a) >= 0 ? top : bottom), lr = (a) => (Math.cos(a) >= 0 ? "mantleR" : "mantleL");
  const aM = th + .55, aI = th + .1, aP = th + .35;
  const midI = box ? [(S.pipe[0] + S.insul[0]) / 2, (S.pipe[1] + S.insul[1]) / 2] : (S.pipe + S.insul) / 2;
  const anchors = {
    mantle: anchor(lr(aM), pin3(S.mantle, aM, FRONT.mantle - .75)),
    insul: anchor(side(aI, "insulTop", "insulBot"), pin3(midI, aI, FRONT.insul)),
    pipe: anchor("pipe", pin3(S.pipe, aP, (FRONT.insul + FRONT.pipe) / 2)),
    medium: anchor("medium", box ? [0, -S.medium[1] * .35, FRONT.pipe] : B.film ? [0, -S.medium * (1 - B.film / 2), FRONT.pipe] : [0, 0, FRONT.pipe]),
  };
  const outer = (s) => (typeof s === "number" ? s : Math.max(s[0], s[1]));

  // the bare pipe at work: heat rises off it, cold pulls drops out of the air. Gone once the shells close.
  const motes = field && !box ? specks(field > 0 ? 46 : 16, outer(S.pipe), field > 0, accent, FRONT.pipe) : null;
  if (motes) scene.add(motes.points);

  // heat field behind the model
  const isoCanvas = section.querySelector(".scene-iso");
  const inkOf = () => (document.documentElement.dataset.theme === "dark" ? "#5f8797" : "#8c9ca3");
  // sound travels as rings: few lines per ring, or the field turns to noise
  const iso = mountIso(isoCanvas, { pointerEl: pin, levels: field === 0 ? 2 : 14, ink: inkOf(), ins: 0 });
  iso?.setMode(field, accent);
  new MutationObserver(() => iso?.setInk(inkOf())).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // the copy that follows the sequence
  const num = section.querySelector(".num"), from = +section.dataset.from, to = +section.dataset.to, dec = +section.dataset.dec;
  const stA = section.querySelector(".state-a"), stB = section.querySelector(".state-b"), gain = section.querySelector(".gain");
  const tags = [...section.querySelectorAll(".tags li")];
  let shownNum = "";

  let W = 1, H = 1, dirty = true;
  const resize = () => {
    W = pin.clientWidth; H = pin.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
    camera.aspect = W / H; dirty = true;
  };
  new ResizeObserver(resize).observe(pin); resize();

  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  if (fine) pin.addEventListener("pointermove", (e) => { const r = pin.getBoundingClientRect(); tilt.tx = (e.clientX - r.left) / r.width * 2 - 1; tilt.ty = (e.clientY - r.top) / r.height * 2 - 1; }, { passive: true });

  const progress = () => { const r = section.getBoundingClientRect(); return still ? 1 : clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  let ps = progress(), last = performance.now(), t = 0;

  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!still) t += dt;
    ps += (progress() - ps) * (1 - Math.exp(-dt * 7));
    const p = ps, wide = W >= 960;
    const ins = out3(band(p, .1, .25)), jac = out3(band(p, .18, .33)), turn = inOut(band(p, .38, .64));
    const step = inOut(band(p, .42, .64)), part = inOut(band(p, .6, .74));

    // camera: end on, the jacket fills a fixed share of the screen; later the whole cut fits
    // the bare pipe comes close first; as the shells arrive the camera backs off until the jacket has its share
    const R0 = Math.min(W, H) * (wide ? .19 : .25), ext = outer(S.mantle), extNow = lerp(Math.min(ext, outer(S.pipe) * 1.8), ext, ins);
    const d0 = (extNow * (H / 2)) / (R0 * tan) + FRONT.mantle;
    const fit = wide ? Math.min(W * .5, H * .95) : W * .98, span = box ? 8.6 : 7.4;
    const d1 = (span * (H / 2)) / (fit * tan);
    const dist = lerp(d0, d1, turn);
    camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0);
    const cx = W * (wide ? .34 : .5), cy = H * (wide ? .5 : .36);
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H); camera.updateProjectionMatrix();

    model.quaternion.slerpQuaternions(q0, q1, turn);
    tilt.x += (tilt.tx - tilt.x) * .06; tilt.y += (tilt.ty - tilt.y) * .06;
    const bx = (tilt.x * .2 + Math.sin(t * .5) * .03) * turn, by = (tilt.y * .14 + Math.cos(t * .4) * .025) * turn;
    qTilt.setFromAxisAngle(v.set(0, 1, 0), bx); qTmp.setFromAxisAngle(v.set(1, 0, 0), by); qTilt.multiply(qTmp);
    model.quaternion.premultiply(qTilt);

    // end on, every layer ends flush (a clean section); in the turn the ends step back like a cutaway
    const zP = (FRONT.mantle - FRONT.pipe) * (1 - step), zI = (FRONT.mantle - FRONT.insul) * (1 - step);
    parts.pipe.position.z = parts.medium.position.z = zP;
    // the shells start just outside the screen, wherever the model sits on it
    const far = (Math.max(cx, W - cx, cy, H - cy) / R0) * ext * 1.25 + ext * 2;
    // in the cut only the jacket opens a little, so the wool shows; the insulation stays closed round the pipe
    parts.insulTop.position.set(0, (1 - ins) * far, zI);
    parts.insulBot.position.set(0, -(1 - ins) * far, zI);
    parts.mantleR.position.set((1 - jac) * far + part * .42, 0, -part * .25);
    parts.mantleL.position.set(-(1 - jac) * far - part * .42, 0, -part * .25);
    streaks.offset.y = (streaks.offset.y - dt * .22) % 1;
    if (motes) motes.step(still ? 0 : dt, 1 - band(p, .06, .2));

    renderer.render(scene, camera);

    // the field sits on the pipe: as far as the outermost closed layer reaches
    if (iso) {
      v.set(0, 0, FRONT.mantle).applyQuaternion(model.quaternion).project(camera);
      const rPx = (r) => (r * (H / 2)) / ((dist - FRONT.mantle) * tan);
      iso.setSource((v.x + 1) / 2 * W, (1 - v.y) / 2 * H, rPx(lerp(outer(S.pipe), ext, ins)));
      iso.setIns(band(p, .12, .36));
      iso.setAlpha(1 - band(p, .38, .52));
      // a glow of the sector colour round the bare pipe, it dies down as the insulation closes
      pin.style.setProperty("--gx", `${((v.x + 1) / 2 * 100).toFixed(2)}%`); pin.style.setProperty("--gy", `${((1 - v.y) / 2 * 100).toFixed(2)}%`);
      pin.style.setProperty("--gr", `${Math.round(rPx(outer(S.pipe)) * 5)}px`); pin.style.setProperty("--ga", (1 - ins * .8).toFixed(3));
    }

    // copy
    const n = lerp(from, to, inOut(band(p, .12, .38)));
    const txt = (dec ? n.toFixed(dec) : String(Math.round(n))).replace(".", ",");
    if (num && txt !== shownNum) { num.textContent = txt; shownNum = txt; }
    // one after the other, never both at once
    const a = band(p, .25, .29), b = band(p, .31, .35);
    stA.style.opacity = 1 - a; stA.style.translate = `0 ${-10 * a}px`;
    stB.style.opacity = b; stB.style.translate = `0 ${10 * (1 - b)}px`;
    const g = out3(band(p, .72, .82));
    gain.style.opacity = g; gain.style.translate = `0 ${24 * (1 - g)}px`; gain.style.visibility = g > .01 ? "visible" : "hidden";
    section.classList.toggle("done", part > .6);
    for (const li of tags) {
      anchors[li.dataset.k].getWorldPosition(v); v.project(camera);
      li.style.setProperty("--x", ((v.x + 1) / 2).toFixed(4)); li.style.setProperty("--y", ((1 - v.y) / 2).toFixed(4));
    }
    dirty = false;
  }

  let raf = 0, visible = false;
  const loop = (now) => { raf = 0; if (!visible) return; frame(now); if (!still) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }, { rootMargin: "100px" }).observe(section);
  if (still) { addEventListener("resize", () => requestAnimationFrame(frame)); setInterval(() => dirty && visible && frame(performance.now()), 300); }
  section.classList.add("live");
}
