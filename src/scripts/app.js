// Page behaviour: splash, the pinned stage (dial, isotherms, the 3D pipe once loaded), the mode switch,
// headings, counters, the service peek, the site journal, the person's heat, sheet, menu, cursor, dock.
import { animate, stagger, splitText, utils } from "animejs";
import { mountIso } from "./iso.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { MODES, TEAM } = JSON.parse($("#data").textContent);
const html = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(pointer: fine)").matches;
const desk = () => innerWidth >= 960;
const band = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const FIELD = { warm: 1, cold: -1, sound: 0 };
let mode = "warm";

/* ── isotherms: hero, Denis, contact ── */
const stage = $(".stage"), pin = $(".pin"), dial = $("#dial");
const isoHero = mountIso($("#iso-hero"), { pointerEl: pin, levels: 15, ink: "#6f97a8" });
const isoPerson = mountIso($("#iso-person"), { pointerEl: $("#team"), levels: 13, ink: "#5f8797", ins: .4 });
const isoContact = mountIso($("#iso-contact"), { pointerEl: $("#kontakt"), levels: 12, ink: "#5f8797", ins: .2, alpha: .7 });
isoPerson?.setMode(1, "#eb5b56");

/* ── mode switch: colours, field, labels, model ── */
let pipe = null;
function setMode(k) {
  mode = k; html.dataset.mode = k;
  const m = MODES[k], i = Object.keys(MODES).indexOf(k);
  $(".modes").style.setProperty("--mi", i);
  $$(".modes button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === k)));
  isoHero?.setMode(m.field, m.accent); isoContact?.setMode(m.field, m.accent);
  pipe?.setMode(k);
  $("#mode-code").textContent = m.code;
  $("#mode-claim").textContent = `${m.claim} Tippen Sie auf eine Schicht für das Datenblatt.`;
  $("#perf-v").textContent = m.perf.value; $("#perf-n").textContent = m.perf.name;
  $("#mid-a").textContent = m.mid[0]; $("#mid-b").textContent = m.mid[1];
  for (const li of $$("#labels li")) {
    const l = m.layers[li.dataset.k];
    li.querySelector("b").textContent = l.name; li.querySelector(".val").textContent = l.value;
  }
}
$$(".modes button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
$(".modes").addEventListener("keydown", (e) => {
  const keys = Object.keys(MODES), i = keys.indexOf(mode);
  const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
  if (n === null) return;
  e.preventDefault(); const k = keys[(n + keys.length) % keys.length]; setMode(k); $(`.modes [data-mode="${k}"]`).focus();
});
setMode("warm");

/* ── the stage loop ── */
const ticks = $$("#dial .ticks line"), needle = $("#dial .needle"), readout = $("#readout"), roV = $("#ro-v"), roU = $("#ro-u");
const labels = $$("#labels li"), leaders = Object.fromEntries($$("#leaders polyline").map((e) => [e.dataset.k, e])), dots = Object.fromEntries($$("#leaders circle").map((e) => [e.dataset.k, e]));
const ptr = { x: .5, y: .5, tx: 0, ty: 0, sx: 0, sy: 0, in: false, px: 0, py: 0 };
let pSmooth = 0, dialBox = { cx: 0, cy: 0, r: 100 }, lastNear = -1, stageVisible = true, t0 = performance.now();

const measureDial = () => {
  const r = dial.getBoundingClientRect(), pr = pin.getBoundingClientRect();
  // the dial is drawn in units of 1000 across; the mantle ring has radius 300
  dialBox = { cx: r.left - pr.left + r.width / 2, cy: r.top - pr.top + r.height / 2, r: r.width * .3 };
};
new ResizeObserver(measureDial).observe(pin); measureDial();

pin.addEventListener("pointermove", (e) => {
  const r = pin.getBoundingClientRect();
  ptr.px = e.clientX - r.left; ptr.py = e.clientY - r.top; ptr.in = true;
  ptr.tx = (ptr.px / r.width) * 2 - 1; ptr.ty = (ptr.py / r.height) * 2 - 1;
}, { passive: true });
pin.addEventListener("pointerleave", () => { ptr.in = false; ptr.tx = ptr.ty = 0; });

const fmt = (n, d = 1) => n.toFixed(d).replace(".", ",");
function readoutFor(F) {
  // what the hand would measure there: temperature, or the sound level for the sound mode
  if (mode === "warm") return [`${fmt(20 + F * 60)} °C`, F > .98 ? "am Medium" : "an Ihrer Hand"];
  if (mode === "cold") return [`${fmt(20 - F * 14)} °C`, F > .98 ? "am Medium" : "Taupunkt 18,8 °C"];
  return [`${fmt(19 + F * 28, 0)} dB(A)`, "Schallpegel"];
}

function stageFrame(now) {
  const t = (now - t0) / 1000;
  const r = stage.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
  pSmooth += (p - pSmooth) * (still ? 1 : .14);
  const ps = pSmooth;
  const hero = 1 - band(ps, 0, .1), pm = band(ps, .5, .66), cl = band(ps, .64, .78);
  stage.style.setProperty("--p", ps.toFixed(4)); stage.style.setProperty("--hero", hero.toFixed(3));
  stage.style.setProperty("--pm", pm.toFixed(3)); stage.style.setProperty("--cl", cl.toFixed(3));
  stage.style.setProperty("--mid", (band(ps, .1, .18) * (1 - band(ps, .44, .52))).toFixed(3));
  stage.classList.toggle("callouts", cl > .4);
  if (r.top <= 40 && r.bottom > 40) top.classList.toggle("light", pm > .5);

  ptr.sx += (ptr.tx - ptr.sx) * .06; ptr.sy += (ptr.ty - ptr.sy) * .06;
  let src = { cx: dialBox.cx, cy: dialBox.cy, r: dialBox.r };
  if (pipe) {
    const out = pipe.frame(ps, dialBox, { x: fine ? ptr.sx : 0, y: fine ? ptr.sy : 0 }, t);
    src = out;
    // leader lines from each layer to its label
    if (cl > 0) placeLabels(out.anchors);
  }
  if (isoHero) {
    isoHero.setSource(src.cx, src.cy, src.r);
    isoHero.setAlpha(1 - pm);
    isoHero.setIns(1 - band(ps, .26, .56)); // the shells open: the heat gets out
  }

  // dial: the needle and the ticks follow the pointer; the readout shows the field at the pointer
  if (hero > .02) {
    const ax = ptr.in ? ptr.px : dialBox.cx + Math.cos(t * .6) * dialBox.r * 1.25, ay = ptr.in ? ptr.py : dialBox.cy + Math.sin(t * .6) * dialBox.r * 1.25;
    const ang = Math.atan2(ay - dialBox.cy, ax - dialBox.cx);
    needle.style.setProperty("--ang", `${(ang * 180) / Math.PI + 90}deg`);
    const near = Math.round(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 120) % 120;
    if (near !== lastNear) {
      lastNear = near;
      ticks.forEach((l, i) => l.classList.toggle("near", Math.min(Math.abs(i - near), 120 - Math.abs(i - near)) <= 4));
    }
    const F = isoHero ? isoHero.sample(ax, ay) : 0;
    const [val, unit] = readoutFor(F);
    roV.textContent = val; roU.textContent = unit;
    readout.style.transform = `translate(${Math.round(ax + 18)}px, ${Math.round(ay + 14)}px)`;
    readout.style.setProperty("--ro", ptr.in || !fine ? 1 : .0001);
  }
  if (!desk() && !ptr.in) readout.style.setProperty("--ro", 1);
}

function placeLabels(A) {
  const W = pin.clientWidth, H = pin.clientHeight, gut = desk() ? 40 : 14;
  const copy = $(".stage-copy").getBoundingClientRect(), top = copy.bottom - pin.getBoundingClientRect().top + 12;
  const sides = { L: [], R: [] };
  for (const li of labels) {
    const a = A[li.dataset.k]; if (!a) continue;
    (a.x < W * (desk() ? .58 : .5) ? sides.L : sides.R).push({ li, a, h: li.offsetHeight || 54, w: li.offsetWidth || 150 });
  }
  for (const [side, list] of Object.entries(sides)) {
    list.sort((m, n) => m.a.y - n.a.y);
    let y = top;
    for (const it of list) {
      // aim at the anchor's height, but keep labels apart and inside the free band
      let ly = Math.max(y, Math.min(it.a.y - it.h / 2 + (side === "L" ? 40 : -40), H - (desk() ? 130 : 150) - it.h));
      y = ly + it.h + 10;
      const lx = side === "L" ? gut : W - gut - it.w;
      it.li.style.transform = `translate(${Math.round(lx)}px, ${Math.round(ly)}px)`;
      const ex = side === "L" ? lx + it.w : lx, ey = ly + it.h / 2, kx = ex + (side === "L" ? 26 : -26);
      leaders[it.li.dataset.k].setAttribute("points", `${it.a.x.toFixed(1)},${it.a.y.toFixed(1)} ${kx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`);
      dots[it.li.dataset.k].setAttribute("cx", it.a.x.toFixed(1)); dots[it.li.dataset.k].setAttribute("cy", it.a.y.toFixed(1));
    }
  }
  const op = String(Math.min(1, Math.max(0, (pSmooth - .64) / .14)));
  $("#leaders").style.opacity = op;
}

let raf = 0;
const loop = (now) => { raf = 0; if (!stageVisible) return; stageFrame(now); raf = requestAnimationFrame(loop); };
new IntersectionObserver(([e]) => { stageVisible = e.isIntersecting; if (stageVisible && !raf) raf = requestAnimationFrame(loop); }).observe(stage);

/* the 3D model: after the first paint, when the browser is idle */
const loadPipe = () => import("./pipe.js").then(async ({ mountPipe }) => {
  const canvas = $("#pipe-gl");
  pipe = await mountPipe(canvas); pipe.setMode(mode);
  requestAnimationFrame(() => canvas.classList.add("on"));
}).catch((e) => console.warn("3D off:", e));
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 600));

/* ── splash: the mark flies onto the header's mark, the curtain lifts, the hero builds itself ── */
const splash = $(".splash");
function ready() {
  html.classList.add("ready");
  idle(loadPipe, { timeout: 1500 });
  headings();
}
if (splash && !html.classList.contains("no-splash")) {
  setTimeout(() => {
    const mark = $(".splash-mark"), a = mark.getBoundingClientRect(), wm = $(".brand .wm").getBoundingClientRect();
    // the mark sits in the first 120 of the wordmark's 425 units
    const bw = wm.height * (120 / 119.8), bx = wm.left + bw / 2, by = wm.top + wm.height / 2;
    mark.animate([{ transform: "none" }, { transform: `translate(${bx - (a.left + a.width / 2)}px, ${by - (a.top + a.height / 2)}px) scale(${bw / a.width})` }],
      { duration: 1000, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" });
    splash.classList.add("lift");
    setTimeout(ready, 380);
    setTimeout(() => splash.remove(), 1050);
  }, 2300);
} else { splash?.remove(); requestAnimationFrame(ready); }

/* ── headings: words rise out of their lines when they come into view ── */
function headings() {
  if (still) return;
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      animate(e.target._words, { y: ["110%", "0%"], opacity: [0, 1], duration: 1100, delay: stagger(55), ease: "outExpo" });
    }
  }, { threshold: .4 });
  for (const h of $$(".split")) {
    const s = splitText(h, { words: { wrap: "clip" } });
    h._words = s.words; utils.set(s.words, { y: "110%", opacity: 0 });
    io.observe(h);
  }
}

/* ── counters ── */
const counters = new IntersectionObserver((es) => {
  for (const e of es) {
    if (!e.isIntersecting) continue;
    counters.unobserve(e.target);
    const el = e.target, to = parseFloat(el.dataset.to), dec = +(el.dataset.dec || 0);
    animate({ v: 0 }, { v: to, duration: 1600, ease: "outExpo", onUpdate: (a) => { el.textContent = fmt(a.targets[0].v, dec); } });
  }
}, { threshold: .6 });
if (!still) $$(".count").forEach((c) => counters.observe(c));

/* ── header: dark or light, by what is under it; dock after the stage ── */
const top = $("#topbar"), dock = $("#dock"), contact = $("#kontakt");
const lights = $$("[data-theme='light']");
let lastY = scrollY, vel = 0;
function onScroll() {
  const line = 40;
  let light = lights.some((s) => { const r = s.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
  if (!light) { const r = stage.getBoundingClientRect(); if (r.top <= line && r.bottom > line && parseFloat(stage.style.getPropertyValue("--pm") || 0) > .5) light = true; }
  top.classList.toggle("light", light);
  const sr = stage.getBoundingClientRect(), cr = contact.getBoundingClientRect();
  dock.classList.toggle("show", sr.bottom < innerHeight * .6 && cr.top > innerHeight * .5);
  vel = scrollY - lastY; lastY = scrollY;
  // past the stage the header steps aside while reading down, and comes back on the way up
  if (sr.bottom < 0 && vel > 6) top.classList.add("hide");
  else if (vel < -6 || sr.bottom >= 0) top.classList.remove("hide");
}
addEventListener("scroll", () => requestAnimationFrame(onScroll), { passive: true }); onScroll();

/* ── marquee: leans into the scroll ── */
let skew = 0;
const mqs = $$(".mq-in");
(function mq() { skew += (Math.max(-8, Math.min(8, vel * -.25)) - skew) * .1; vel *= .9; for (const m of mqs) m.style.setProperty("--skew", `${skew.toFixed(2)}deg`); requestAnimationFrame(mq); })();

/* ── services: an accordion with a real height animation. One row open at a time; the row you tapped stays
      where it is on screen while the others close, and its content arrives in a short cascade ── */
{
  const DUR = still ? 0 : 700, EASE = "cubic-bezier(.22, 1, .36, 1)";
  const rows = $$(".row");
  const toggle = (row, open) => {
    const d = row.querySelector("details"), sum = d.querySelector("summary");
    d._anim?.cancel();
    const from = d.getBoundingClientRect().height;
    row.classList.toggle("is-open", open);
    d.open = true;                                    // measured open; closed again at the end if closing
    const to = open ? d.scrollHeight : sum.offsetHeight;
    d.style.overflow = "clip";
    const a = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: DUR, easing: EASE });
    d._anim = a;
    a.onfinish = () => { d._anim = null; d.style.overflow = ""; if (!open) d.open = false; };
    if (open && DUR) {
      const parts = [d.querySelector(".rb-fig"), ...d.querySelectorAll(".row-txt > *")];
      parts.forEach((el, i) => el.animate(
        [{ opacity: 0, transform: i ? "translateY(18px)" : "scale(.97)" }, { opacity: 1, transform: "none" }],
        { duration: 600, delay: 90 + i * 70, easing: EASE, fill: "backwards" }));
    }
  };
  for (const row of rows) {
    const sum = row.querySelector("summary");
    sum.addEventListener("click", (e) => {
      e.preventDefault();
      const open = !row.classList.contains("is-open");
      // keep the tapped row's head fixed on screen while rows above it close
      const y0 = sum.getBoundingClientRect().top, t0 = performance.now();
      for (const r of rows) if (r !== row && r.classList.contains("is-open")) toggle(r, false);
      toggle(row, open);
      (function hold() {
        const dy = sum.getBoundingClientRect().top - y0;
        if (Math.abs(dy) > .5) scrollBy(0, dy);
        if (performance.now() - t0 < DUR + 60) requestAnimationFrame(hold);
      })();
      sum.setAttribute("aria-expanded", String(open));
    });
  }
}

/* ── services: on desktop a photo follows the cursor over the rows ── */
const peek = $("#peek"), peekImg = peek.querySelector("img");
const pk = { x: 0, y: 0, tx: 0, ty: 0, r: 0, on: false };
if (fine) {
  for (const row of $$(".row")) {
    const sum = row.querySelector("summary");
    sum.addEventListener("pointerenter", () => { if (row.classList.contains("is-open")) return; if (!peekImg.src.endsWith(row.dataset.img)) peekImg.src = row.dataset.img; pk.on = true; peek.classList.add("on"); });
    sum.addEventListener("pointerleave", () => { pk.on = false; peek.classList.remove("on"); });
    sum.addEventListener("click", () => { pk.on = false; peek.classList.remove("on"); });
  }
  addEventListener("pointermove", (e) => { pk.tx = e.clientX; pk.ty = e.clientY; }, { passive: true });
  (function follow() {
    const dx = pk.tx - pk.x; pk.x += dx * .12; pk.y += (pk.ty - pk.y) * .12; pk.r += (Math.max(-12, Math.min(12, dx * .08)) - pk.r) * .1;
    if (pk.on || peek.classList.contains("on")) peek.style.transform = `translate(${pk.x - 160}px, ${pk.y - 120}px) rotate(${pk.r}deg)`;
    requestAnimationFrame(follow);
  })();
}

/* ── site journal: a strip that scrolls natively (swipe), can be dragged with the mouse, and leans with its speed ── */
const strip = $("#strip"), jrProg = $("#jr-prog");
{
  let down = null, lastX = 0, v = 0, lean = 0, prevLeft = strip.scrollLeft;
  strip.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") return; down = e.clientX; lastX = e.clientX; v = 0; strip.classList.add("drag"); strip.setPointerCapture(e.pointerId); });
  strip.addEventListener("pointermove", (e) => { if (down === null) return; const dx = e.clientX - lastX; lastX = e.clientX; v = dx; strip.scrollLeft -= dx; });
  const up = () => {
    if (down === null) return; down = null; strip.classList.remove("drag");
    // let it run out, then snap to the nearest photo
    (function glide() { v *= .93; strip.scrollLeft -= v; if (Math.abs(v) > .5) requestAnimationFrame(glide); else strip.classList.remove("free"); })();
    strip.classList.add("free");
  };
  strip.addEventListener("pointerup", up); strip.addEventListener("pointercancel", up);
  (function frame() {
    const d = strip.scrollLeft - prevLeft; prevLeft = strip.scrollLeft;
    lean += (Math.max(-6, Math.min(6, d * .25)) - lean) * .12;
    strip.style.setProperty("--lean", `${lean.toFixed(2)}deg`);
    const max = strip.scrollWidth - strip.clientWidth;
    jrProg.style.transform = `scaleX(${max > 0 ? (strip.scrollLeft / max).toFixed(3) : 0})`;
    requestAnimationFrame(frame);
  })();
}

/* ── team: Roger, Denis, Marc. The one in front gives off heat; tabs, swipe or the timer switch ── */
const person = $("#team"), psCanvas = $("#iso-person"), psImgs = $$(".ps-img"), psTabs = $$(".ps-tabs button");
const psName = $("#ps-name");
let who = 0, psOn = false, psTimer = 0, psPaused = false;
const PAD = .3;
const psRect = () => {
  const c = psCanvas.getBoundingClientRect(), r = psImgs[who].getBoundingClientRect();
  return { x: r.left - c.left - r.width * PAD, y: r.top - c.top - r.height * PAD, w: r.width * (1 + 2 * PAD), h: r.height * (1 + 2 * PAD) };
};
// the silhouette goes in with a transparent margin, so blurring never smears the photo's cut edges outward;
// the shader hides the lines where the figure fades out at the bottom
// It is blurred here once (three box passes ≈ a gaussian), so the heat lines run in smooth curves; the bottom of the
// photo, where it is cut off, fades out first so no line follows that straight edge.
const silhouette = (im) => {
  const w = 150, h = Math.round((w * im.naturalHeight) / im.naturalWidth), px = Math.round(w * PAD), py = Math.round(h * PAD);
  const c = document.createElement("canvas"), W = (c.width = w + 2 * px), H = (c.height = h + 2 * py);
  const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, px, py, w, h);
  const d = x.getImageData(0, 0, W, H), a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const k = (y - py) / h, fade = k < .5 ? 1 : k > .95 ? 0 : 1 - (k - .5) / .45;
    for (let i = 0; i < W; i++) a[y * W + i] = (d.data[(y * W + i) * 4 + 3] / 255) * fade * fade;
  }
  const R = 11, box = (src, dst, n, len, step, line) => { // one running-mean pass along rows or columns
    for (let l = 0; l < n; l++) {
      const o = l * line; let s = 0;
      for (let i = -R; i <= R; i++) s += src[o + Math.min(len - 1, Math.max(0, i)) * step];
      for (let i = 0; i < len; i++) {
        dst[o + i * step] = s / (2 * R + 1);
        s += src[o + Math.min(len - 1, i + R + 1) * step] - src[o + Math.max(0, i - R) * step];
      }
    }
  };
  for (let pass = 0; pass < 3; pass++) { box(a, b, H, W, 1, W); box(b, a, W, H, W, 1); }
  for (let i = 0; i < W * H; i++) a[i] = Math.min(1, a[i] * 1.15);
  return { data: a, w: W, h: H };
};
const heatOn = () => { const im = psImgs[who]; if (!isoPerson || !im.naturalWidth) return; isoPerson.setMask(silhouette(im), psRect()); };
psImgs.forEach((im) => (im.complete ? 0 : im.addEventListener("load", () => im === psImgs[who] && heatOn(), { once: true })));
// a name that scrambles into the next one, like a counter settling
const SCR = "ABCDEFGHIJKLMNOPRSTUVWXYZ0123456789";
function scramble(el, to) {
  const from = el.textContent, len = Math.max(from.length, to.length), t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 520);
    el.textContent = Array.from({ length: len }, (_, i) => (i < Math.floor(k * len) ? to[i] || "" : i < to.length ? SCR[(Math.random() * SCR.length) | 0].toLowerCase() : "")).join("");
    if (k < 1) requestAnimationFrame(step); else el.textContent = to;
  };
  requestAnimationFrame(step);
}
function show(i) {
  i = (i + TEAM.length) % TEAM.length; if (i === who) return;
  const dir = i > who ? 1 : -1;
  psImgs[who].removeAttribute("data-on"); psImgs[who].setAttribute("aria-hidden", "true"); psImgs[who].dataset.out = dir;
  const prev = psImgs[who]; setTimeout(() => delete prev.dataset.out, 700);
  who = i;
  psImgs[who].dataset.in = dir; psImgs[who].setAttribute("data-on", ""); psImgs[who].setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => requestAnimationFrame(() => delete psImgs[who].dataset.in));
  psTabs.forEach((b, k) => b.setAttribute("aria-selected", String(k === who)));
  still ? (psName.textContent = TEAM[who].name) : scramble(psName, TEAM[who].name);
  heatOn(); restart();
}
// the timer: each person stays six seconds; the active tab fills up meanwhile
function restart() {
  clearTimeout(psTimer);
  person.style.setProperty("--dur", "6s"); person.classList.remove("run"); void person.offsetWidth;
  if (psOn && !psPaused && !still) { person.classList.add("run"); psTimer = setTimeout(() => show(who + 1), 6000); }
}
psTabs.forEach((b) => b.addEventListener("click", () => { psPaused = true; show(+b.dataset.i); person.classList.remove("run"); }));
let sx = null;
$("#ps-stage").addEventListener("pointerdown", (e) => { sx = e.clientX; });
$("#ps-stage").addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 50) { psPaused = true; show(who + (e.clientX < sx ? 1 : -1)); person.classList.remove("run"); } sx = null; });
new IntersectionObserver(([e]) => { psOn = e.isIntersecting; if (psOn) { heatOn(); tick(); } restart(); }, { threshold: .25 }).observe(person);
// the figure moves (scroll-driven rise, pointer): keep the heat on it while the section is on screen
const tick = () => { if (!psOn) return; if (isoPerson && psImgs[who].naturalWidth) isoPerson.setMaskRect(psRect()); requestAnimationFrame(tick); };
person.addEventListener("pointermove", (e) => {
  const r = person.getBoundingClientRect();
  person.style.setProperty("--px", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
  person.style.setProperty("--py", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
}, { passive: true });

/* ── contact: the phone number is the warm spot ── */
if (isoContact) {
  const tel = $(".ct-tel"), cc = $("#iso-contact");
  const place = () => { const c = cc.getBoundingClientRect(), r = tel.getBoundingClientRect(); isoContact.setSource(r.left - c.left + r.width * .5, r.top - c.top + r.height * .5, r.height * .55); };
  new ResizeObserver(place).observe(contact); place();
  isoContact.setMode(FIELD[mode], MODES[mode].accent);
}

/* ── the thermal scope, loaded when it comes near ── */
const scope = $("#scope");
new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); import("./thermal.js").then(({ mountThermal }) => mountThermal(scope)); } }, { rootMargin: "600px" }).observe(scope);

/* ── sheet: a layer's data sheet ── */
const sheet = $("#sheet"), shBody = $("#sh-body");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function openLayer(k) {
  const m = MODES[mode], l = m.layers[k];
  shBody.innerHTML =
    `<p class="kicker mono" style="--n:0">${esc(l.label)} der ${esc(m.name)}</p>` +
    `<h3 class="display" id="sh-title" style="--n:1">${esc(l.name)}</h3>` +
    `<p style="--n:2">${esc(l.desc)}</p>` +
    `<dl class="spec" style="--n:3">${l.specs.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>` +
    (l.maker ? `<p class="sh-maker" style="--n:4"><span class="mono">Hersteller</span><span>${esc(l.maker)}</span></p>` : "") +
    `<p class="kicker mono" style="--n:5">${esc(m.perf.name)}: <b style="color:var(--accent)">${esc(m.perf.value)}</b></p>`;
  sheet.showModal();
}
$$("#labels button").forEach((b) => b.addEventListener("click", () => openLayer(b.dataset.layer)));
$("#sh-x").addEventListener("click", () => sheet.close());
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });

/* ── menu ── */
const menu = $("#menu");
$("#menu-open").addEventListener("click", () => menu.showModal());
$("#menu-x").addEventListener("click", () => menu.close());
$$("#menu a").forEach((a) => a.addEventListener("click", () => menu.close()));

/* ── cursor and magnetic buttons (mouse only) ── */
if (fine && !still) {
  const cur = $("#cursor"), lab = cur.querySelector("span"), c = { x: -100, y: -100, tx: -100, ty: -100 };
  addEventListener("pointermove", (e) => {
    c.tx = e.clientX; c.ty = e.clientY;
    const tgt = e.target.closest?.("[data-cursor]");
    cur.classList.toggle("label", !!tgt && !e.target.closest("#scope")); lab.textContent = tgt?.dataset.cursor || "";
    cur.classList.toggle("hide", !!e.target.closest("#scope, #pipe-gl, .pin"));
  }, { passive: true });
  (function move() { c.x += (c.tx - c.x) * .25; c.y += (c.ty - c.y) * .25; cur.style.transform = `translate(${c.x}px, ${c.y}px)`; requestAnimationFrame(move); })();
  for (const m of $$(".mag")) {
    m.addEventListener("pointermove", (e) => { const r = m.getBoundingClientRect(); m.style.translate = `${(e.clientX - r.left - r.width / 2) * .22}px ${(e.clientY - r.top - r.height / 2) * .3}px`; });
    m.addEventListener("pointerleave", () => { m.style.translate = ""; });
  }
}
