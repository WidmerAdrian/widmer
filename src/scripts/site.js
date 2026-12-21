// Everything that moves after the first paint. Theme and the arriving circle are decided inline in the head.
import { animate, onScroll } from "animejs";

const d = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const io = (cb, opts) => new IntersectionObserver((es) => es.forEach(cb), opts);

// ── remember where a link was tapped: the next page opens as a circle from there ──
addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || a.origin !== location.origin || a.target || e.metaKey || e.ctrlKey) return;
  try { sessionStorage.setItem("wd-tap", JSON.stringify({ x: Math.round(e.clientX), y: Math.round(e.clientY) })); } catch { }
});

// ── theme: the toggle (dark brand page by default, paper on request); opens as a circle ──
const setTheme = (t, x, y) => {
  if (d.dataset.theme === t) return;
  if (!document.startViewTransition || reduce) { d.dataset.theme = t; return; }
  d.style.setProperty("--rx", x + "px"); d.style.setProperty("--ry", y + "px");
  d.classList.add("vt-circle", "vt-theme");
  document.startViewTransition(() => { d.dataset.theme = t; }).finished.finally(() => d.classList.remove("vt-circle", "vt-theme"));
};
const btn = document.getElementById("theme");
const fromBtn = (t) => { const r = btn.getBoundingClientRect(); setTheme(t, r.left + r.width / 2, r.top + r.height / 2); };
btn?.addEventListener("click", () => {
  const t = d.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("wd-theme", t); } catch { }
  fromBtn(t);
});

// ── headings rise word by word ──
document.querySelectorAll("[data-split]").forEach((h) => {
  h.innerHTML = h.textContent.trim().split(/\s+/).map((w, k) => `<span class="w"><span style="--k:${k}">${w}</span></span>`).join(" ");
  h.setAttribute("data-reveal", "");
});

// ── reveal once in view ──
const revealer = io((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revealer.unobserve(e.target); } }, { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll("[data-reveal]").forEach((el) => revealer.observe(el));

// ── loops (floating renders, ripples, waves, drops) only run while their section is on screen ──
const pauser = io((e) => e.target.classList.toggle("paused", !e.isIntersecting));
document.querySelectorAll(".hero, .scene").forEach((el) => pauser.observe(el));

// ── start page ──
const pick = document.getElementById("pick");
if (pick) {
  // the dock appears once the four entries are passed
  io((e) => d.classList.toggle("dock-on", !e.isIntersecting && e.boundingClientRect.top < 0)).observe(pick);
  // each photo drifts a little with the pointer
  if (matchMedia("(hover: hover)").matches && !reduce) pick.querySelectorAll(".card").forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.setProperty("--mx", x.toFixed(3)); c.style.setProperty("--my", y.toFixed(3));
    });
    c.addEventListener("pointerleave", () => { c.style.removeProperty("--mx"); c.style.removeProperty("--my"); });
  });
}

// the statement lights up word by word
const say = document.getElementById("say");
if (say) {
  const words = [...say.children];
  if (reduce) words.forEach((w) => w.style.setProperty("--o", 1));
  else animate(words, { "--o": [0.18, 1], ease: "linear", delay: (_, i) => i * 60, duration: 300,
    autoplay: onScroll({ target: say, enter: "bottom top", leave: "center bottom", sync: 0.4 }) });
}

// the photo row: swipe on phones, scroll or drag with the mouse; it keeps gliding a little after a throw
const track = document.getElementById("track");
if (track && matchMedia("(pointer: fine)").matches) {
  let down = null, v = 0, lastX = 0, lastT = 0, glide = 0;
  track.addEventListener("pointerdown", (e) => {
    if (e.button) return; cancelAnimationFrame(glide);
    down = { x: e.clientX, left: track.scrollLeft, moved: false }; lastX = e.clientX; lastT = performance.now(); v = 0;
  });
  addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (!down.moved && Math.abs(dx) > 4) { down.moved = true; track.classList.add("dragging"); track.setPointerCapture?.(e.pointerId); }
    if (!down.moved) return;
    track.scrollLeft = down.left - dx;
    const now = performance.now(); v = (lastX - e.clientX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now;
  });
  addEventListener("pointerup", () => {
    if (!down) return; const moved = down.moved; down = null; track.classList.remove("dragging");
    if (!moved || reduce) return;
    let speed = v * 16;
    const step = () => { track.scrollLeft += speed; speed *= .94; if (Math.abs(speed) > .4) glide = requestAnimationFrame(step); };
    glide = requestAnimationFrame(step);
  });
  track.addEventListener("dragstart", (e) => e.preventDefault());
}

// ── lazy parts: the live explanation and the team stage load once they come near ──
const near = (el, load) => { const o = io((e) => { if (e.isIntersecting) { o.disconnect(); load(); } }, { rootMargin: "120% 0px" }); o.observe(el); };
const scene = document.querySelector(".scene");
if (scene) {
  near(scene, () => import("./scene.js").then((m) => m.mountScene(scene)));
  // the dock keeps the chapter: from the build on Wärme straight to the build on Kälte
  const tabs = [...document.querySelectorAll(".dock-tabs a")];
  const chapter = io((e) => {
    if (!e.isIntersecting) return;
    const hash = e.target.id ? "#" + e.target.id : "";
    tabs.forEach((a) => { a.href = a.dataset.slug + hash; });
  }, { rootMargin: "-45% 0px -45% 0px" });
  document.querySelectorAll(".s-hero, #aufbau, #kontakt").forEach((el) => chapter.observe(el));
}

const crew = document.querySelector("[data-crew]");
if (crew) near(crew, () => import("./team.js").then((m) => m.mountTeam(crew)));
