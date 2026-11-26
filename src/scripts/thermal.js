// The thermal scope: the photo of a plant room seen through a thermal camera.
// A lens follows the pointer (on phones it sweeps by itself); "fixieren" opens the whole picture,
// split into "ohne Dämmung" (left, hot) and "mit Dämmung" (right, the same pipes, cool). The split can be dragged.
// The thermal look is computed from the photo's brightness with an inferno-like palette. WebGL2, no library.

const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D img; uniform vec2 res, isz; uniform vec3 lens; uniform float t, open, split, dpr;
vec3 inferno(float x) {
  x = clamp(x, 0., 1.);
  vec3 c0 = vec3(.04, .02, .14), c1 = vec3(.23, .06, .44), c2 = vec3(.55, .16, .51), c3 = vec3(.87, .29, .41), c4 = vec3(.99, .62, .43), c5 = vec3(.99, .99, .75);
  return x < .2 ? mix(c0, c1, x / .2) : x < .4 ? mix(c1, c2, (x - .2) / .2) : x < .6 ? mix(c2, c3, (x - .4) / .2) : x < .8 ? mix(c3, c4, (x - .6) / .2) : mix(c4, c5, (x - .8) / .2);
}
void main() {
  // object-fit: cover
  float ra = res.x / res.y, ia = isz.x / isz.y;
  vec2 s = ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.);
  vec2 tuv = (uv - .5) * s + .5;
  vec3 photo = texture(img, tuv).rgb;
  // a thermal camera sees blur: average a small neighbourhood
  vec2 px = 3. / isz;
  vec3 b = (texture(img, tuv + px).rgb + texture(img, tuv - px).rgb + texture(img, tuv + vec2(px.x, -px.y)).rgb + texture(img, tuv + vec2(-px.x, px.y)).rgb) * .25;
  float lum = dot(mix(photo, b, .6), vec3(.3, .55, .15));
  // The photo shows black elastomer insulation. Without it, those pipes would be the hot things in the room:
  // dark reads hot, the bright walls stay at room temperature. With it, the surfaces sit near the room.
  float pipe = 1. - smoothstep(.07, .26, lum);
  float hot = pipe * .8 + max(photo.r - photo.b, 0.) * .25 + .1;
  float cool = .1 + lum * .22 + pipe * .05;
  vec2 p = uv * res;
  bool insulated = p.x > split * res.x;
  float T = insulated ? cool : hot;
  T += sin(p.y * .9 + t * 20.) * .006;                       // a faint sensor line noise
  vec3 th = inferno(T);
  // where the thermal view shows: the lens, or everything once fixed
  float dl = length(p - lens.xy);
  float inLens = 1. - smoothstep(lens.z - 1.5, lens.z + 1.5, dl);
  float m = max(inLens, open);
  vec3 col = mix(photo, th, m);
  // the lens rim and its crosshair
  float rim = (1. - smoothstep(0., 1.5, abs(dl - lens.z))) * (1. - open);
  float cross = (1. - smoothstep(0., 1., min(abs(p.x - lens.x), abs(p.y - lens.y)))) * step(dl, 14.) * step(5., dl) * inLens;
  col = mix(col, vec3(1.), max(rim * .9, cross * .8));
  o = vec4(col, 1.);
}`;

export function mountThermal(scope) {
  const canvas = scope.querySelector(".scope-gl"), photoEl = scope.querySelector(".scope-img"), read = scope.querySelector(".scope-read"), lock = scope.querySelector(".scope-lock");
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ["img", "res", "isz", "lens", "t", "open", "split", "dpr"]) U[n] = gl.getUniformLocation(prog, n);

  let W = 1, H = 1, dpr = 1, raf = 0, visible = false, ready = false;
  const lens = { x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0 }, st = { open: 0, to: 0, split: .5 };
  let hand = false, lastMove = 0, sample = null;
  const t0 = performance.now();

  const img = new Image(); img.decoding = "async"; img.src = scope.dataset.photo;
  img.onload = () => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U.img, 0); gl.uniform2f(U.isz, img.naturalWidth, img.naturalHeight);
    // a small copy to read temperatures from at the pointer
    const c = document.createElement("canvas"); c.width = 96; c.height = Math.round(96 * img.naturalHeight / img.naturalWidth);
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
    sample = { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
    ready = true; canvas.classList.add("on"); start();
  };

  const resize = () => {
    const r = scope.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(devicePixelRatio, 1.75);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    lens.tr = Math.min(W, H) * (W < 700 ? .26 : .2);
  };
  new ResizeObserver(resize).observe(scope); resize();

  // the temperature under a point, the same mapping as the shader (roughly), shown as °C
  const tempAt = (x, y) => {
    if (!sample) return null;
    const ra = W / H, ia = sample.w / sample.h, s = ra > ia ? [1, ia / ra] : [ra / ia, 1];
    const u = (x / W - .5) * s[0] + .5, v = (y / H - .5) * s[1] + .5;
    const i = (Math.min(sample.h - 1, Math.max(0, Math.floor(v * sample.h))) * sample.w + Math.min(sample.w - 1, Math.max(0, Math.floor(u * sample.w)))) * 4;
    const [r, g, b] = [sample.data[i] / 255, sample.data[i + 1] / 255, sample.data[i + 2] / 255];
    const lum = r * .3 + g * .55 + b * .15, q = Math.min(1, Math.max(0, (lum - .07) / .19)), pipe = 1 - q * q * (3 - 2 * q);
    const T = st.to && x > st.split * W ? .1 + lum * .22 + pipe * .05 : pipe * .8 + Math.max(r - b, 0) * .25 + .1;
    return (18 + Math.max(0, Math.min(1, T)) * 64).toFixed(1).replace(".", ",");
  };

  const draw = (now) => {
    const t = (now - t0) / 1000;
    if (!hand || now - lastMove > 2200) { // nobody at the scope: the lens sweeps along the pipes by itself
      hand = false;
      lens.tx = W * (.5 + .32 * Math.sin(t * .45)); lens.ty = H * (.45 + .22 * Math.sin(t * .7 + 1));
    }
    lens.x += (lens.tx - lens.x) * .14; lens.y += (lens.ty - lens.y) * .14; lens.r += (lens.tr * (st.open > .5 ? 0 : 1) - lens.r) * .1;
    st.open += (st.to - st.open) * .07;
    gl.uniform2f(U.res, W, H); gl.uniform1f(U.dpr, dpr); gl.uniform3f(U.lens, lens.x, lens.y, lens.r);
    gl.uniform1f(U.t, t); gl.uniform1f(U.open, st.open); gl.uniform1f(U.split, st.to ? st.split : 2.);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const T = tempAt(lens.x, lens.y);
    if (T) {
      read.textContent = `${T} °C`;
      const rx = Math.min(W - 84, Math.max(8, lens.x + 14)), ry = Math.min(H - 40, Math.max(52, lens.y - 34));
      read.style.transform = `translate(${rx}px, ${ry}px)`;
    }
  };
  const loop = (now) => { raf = 0; if (!visible || !ready) return; draw(now); raf = requestAnimationFrame(loop); };
  const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; scope.classList.toggle("reading", visible); if (visible) start(); }).observe(scope);

  let dragSplit = false;
  scope.addEventListener("pointermove", (e) => {
    const r = scope.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (dragSplit) { st.split = Math.min(.9, Math.max(.1, x / W)); scope.style.setProperty("--split", `${st.split * 100}%`); }
    hand = true; lastMove = performance.now(); lens.tx = x; lens.ty = y;
  });
  scope.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const r = scope.getBoundingClientRect(), x = e.clientX - r.left;
    if (st.to && Math.abs(x - st.split * W) < 34) { dragSplit = true; scope.setPointerCapture(e.pointerId); }
    hand = true; lastMove = performance.now(); lens.tx = x; lens.ty = e.clientY - r.top;
  });
  const up = () => { dragSplit = false; };
  scope.addEventListener("pointerup", up); scope.addEventListener("pointercancel", up);
  lock.addEventListener("click", () => {
    st.to = st.to ? 0 : 1;
    scope.classList.toggle("locked", !!st.to); lock.setAttribute("aria-pressed", String(!!st.to));
    lock.querySelector("span").textContent = st.to ? "Lupe" : "Wärmebild fixieren";
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { st.to = st.open = 1; scope.classList.add("locked"); }
}
