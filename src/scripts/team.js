// The team stage: the portrait gives off heat (its silhouette feeds the iso field), the hand warms the lines too.
// With more than one person: tabs, swipe and a six second timer whose progress fills the active tab.
import { mountIso } from "./iso.js";

export function mountTeam(crew) {
  const imgs = [...crew.querySelectorAll(".crew-img")], tabs = [...crew.querySelectorAll(".crew-tabs button")];
  const name = crew.querySelector(".crew-name span"), canvas = crew.querySelector(".crew-iso"), fig = crew.querySelector(".crew-fig");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const accent = getComputedStyle(crew).getPropertyValue("--heat").trim() || "#eb5b56";
  const iso = mountIso(canvas, { pointerEl: crew, levels: 13, ink: "#5f8797", ins: .4 });
  iso?.setMode(1, accent);
  let who = 0, on = false, timer = 0, paused = false;

  // the silhouette goes in with a transparent margin, blurred once (three box passes), so the lines run in smooth
  // curves; the bottom, where the photo is cut off, fades out first so no line follows that straight edge
  const PAD = .3;
  const rect = () => {
    const c = canvas.getBoundingClientRect(), r = imgs[who].getBoundingClientRect();
    return { x: r.left - c.left - r.width * PAD, y: r.top - c.top - r.height * PAD, w: r.width * (1 + 2 * PAD), h: r.height * (1 + 2 * PAD) };
  };
  const silhouette = (im) => {
    const w = 150, h = Math.round((w * im.naturalHeight) / im.naturalWidth), px = Math.round(w * PAD), py = Math.round(h * PAD);
    const c = document.createElement("canvas"), W = (c.width = w + 2 * px), H = (c.height = h + 2 * py);
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, px, py, w, h);
    const d = x.getImageData(0, 0, W, H), a = new Float32Array(W * H), b = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const k = (y - py) / h, fade = k < .5 ? 1 : k > .95 ? 0 : 1 - (k - .5) / .45;
      for (let i = 0; i < W; i++) a[y * W + i] = (d.data[(y * W + i) * 4 + 3] / 255) * fade * fade;
    }
    const R = 11, box = (src, dst, n, len, step, line) => {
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
  const heat = () => { const im = imgs[who]; if (iso && im.complete && im.naturalWidth) iso.setMask(silhouette(im), rect()); };
  imgs.forEach((im) => im.addEventListener("load", () => im === imgs[who] && heat()));
  // portraits are lazy: fetch them all once the stage comes near, so a switch never waits
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { imgs.forEach((im) => (im.loading = "eager")); o.disconnect(); } }, { rootMargin: "100%" }).observe(crew);

  // the name settles letter by letter into the next one
  const SCR = "abcdefghijklmnoprstuvwxyz";
  const scramble = (to) => {
    const len = Math.max(name.textContent.length, to.length), t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 520);
      name.textContent = Array.from({ length: len }, (_, i) => (i < Math.floor(k * len) ? to[i] || "" : i < to.length ? SCR[(Math.random() * SCR.length) | 0] : "")).join("");
      if (k < 1) requestAnimationFrame(step); else name.textContent = to;
    };
    requestAnimationFrame(step);
  };
  const show = (i) => {
    i = (i + imgs.length) % imgs.length; if (i === who) return;
    const dir = i > who ? 1 : -1, prev = imgs[who];
    prev.removeAttribute("data-on"); prev.setAttribute("aria-hidden", "true"); prev.dataset.out = dir;
    setTimeout(() => delete prev.dataset.out, 700);
    who = i;
    imgs[who].dataset.in = dir; imgs[who].setAttribute("data-on", ""); imgs[who].removeAttribute("aria-hidden");
    requestAnimationFrame(() => requestAnimationFrame(() => delete imgs[who].dataset.in));
    tabs.forEach((b, k) => b.setAttribute("aria-selected", String(k === who)));
    still ? (name.textContent = imgs[who].dataset.name) : scramble(imgs[who].dataset.name);
    heat(); restart();
  };
  const restart = () => {
    clearTimeout(timer); crew.classList.remove("run"); void crew.offsetWidth;
    if (tabs.length && on && !paused && !still) { crew.classList.add("run"); timer = setTimeout(() => show(who + 1), 6000); }
  };
  const hold = (i) => { paused = true; show(i); crew.classList.remove("run"); };
  tabs.forEach((b) => b.addEventListener("click", () => hold(+b.dataset.i)));
  let sx = null;
  if (tabs.length) {
    fig.addEventListener("pointerdown", (e) => { sx = e.clientX; });
    fig.addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 50) hold(who + (e.clientX < sx ? 1 : -1)); sx = null; });
  }
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) { heat(); tick(); } restart(); }, { threshold: .25 }).observe(crew);
  // the figure moves with the pointer: keep the heat on it while on screen
  const tick = () => { if (!on) return; if (iso && imgs[who].naturalWidth) iso.setMaskRect(rect()); requestAnimationFrame(tick); };
  crew.addEventListener("pointermove", (e) => {
    const r = crew.getBoundingClientRect();
    crew.style.setProperty("--px", ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
    crew.style.setProperty("--py", ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
  }, { passive: true });
}
