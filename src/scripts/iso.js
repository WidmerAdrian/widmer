// Isotherms: contour lines of a temperature field, like a topographic map of heat.
// Sources: the pipe (insulated: the heat stays close), the pointer (a warm hand, with a short trail),
// and optionally a cut-out photo whose silhouette radiates (Denis' body heat).
// Mode 1 = hot pipe, -1 = cold pipe, 0 = sound (the field becomes travelling rings instead of heat).
// One WebGL2 fragment shader, no library. Draws only while on screen.

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 res;            // canvas size in css px
uniform float dpr, t, mode, alpha, ins, levels;
uniform vec3 src;            // pipe centre (css px, from top-left) and radius (px)
uniform vec4 ptr[6];         // pointer trail: x, y (px), age (s), strength
uniform vec3 hot, cold, ink;
uniform sampler2D mask, mask2; uniform vec4 mrect, mrect2; uniform float hasMask, mmix;
// a pre-blurred silhouette (alpha), placed by its rect; two of them so one person can fade into the next
float heatOf(sampler2D tx, vec4 rc, vec2 p) {
  vec2 uv = (p - rc.xy) / rc.zw;
  return (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) ? 0. : texture(tx, uv).r;
}

float warp(vec2 p) {         // slow folds, so the lines breathe like warm air
  vec2 q = p / res.y * 3.;
  q += .30 * vec2(sin(q.y * 1.7 + t * .16), cos(q.x * 1.4 - t * .13));
  q += .15 * vec2(sin(q.y * 3.1 - t * .21), cos(q.x * 2.7 + t * .18));
  return sin(q.x * 1.3) * cos(q.y * 1.1) * .5 + .5;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr;
  float r = src.z > 0. ? length(p - src.xy) / src.z : 1e3;
  float F = 0., ring = 0., fadeB = 1.;

  if (mode != 0.) {
    // heat: full inside the mantle, then a falloff that the insulation makes steep
    float k = mix(.45, 2.2, ins);
    F = r < 1. ? 1. : exp(-(r - 1.) * k) * mix(.75, .55, ins);
    for (int i = 0; i < 6; i++) {
      vec4 q = ptr[i]; if (q.w <= 0.) continue;
      float d = length(p - q.xy) / (res.y * .16);
      F += exp(-d * d) * q.w * exp(-q.z * 1.4) * .55;
    }
    if (hasMask > .5) {
      vec2 uv = (p - mrect.xy) / mrect.zw;
      // where the figure itself fades out at the bottom, its lines fade too (soft on every side: no seams)
      fadeB = 1. - smoothstep(.58, .74, uv.y) * smoothstep(.02, .2, uv.x) * (1. - smoothstep(.8, .98, uv.x));
      F += mix(heatOf(mask, mrect, p), heatOf(mask2, mrect2, p), mmix) * 1.5;
    }
    F += (warp(p) - .5) * .09;
  } else {
    // sound: rings travel out from the pipe and from the pointer, and fade where the insulation takes them
    float att = exp(-max(r - 1., 0.) * mix(.25, 1.1, ins));
    float rs = length(p - src.xy) / max(src.z, res.y * .22);    // calm spacing: about 1/20 of the height between lines
    ring = sin((rs * 4.2 - t * 1.6) * 3.14159) * att * step(1., r);
    for (int i = 0; i < 6; i++) {
      vec4 q = ptr[i]; if (q.w <= 0.) continue;
      float d = length(p - q.xy) / (res.y * .08);
      ring += sin((d * 2. - q.z * 6.) * 3.14159) * exp(-d * .5) * exp(-q.z * 1.6) * q.w * smoothstep(0., .4, q.z);
    }
    F = clamp(r < 1. ? 1. : att, 0., 1.);
  }

  float v = (mode != 0. ? F : ring * .5 + .5) * levels;
  float w = fwidth(v);
  float d = abs(fract(v) - .5);
  float line = smoothstep(.5 - w * 1.6, .5 - w * .3, d);           // thin contour
  float idx = floor(v + .5);
  float major = mod(idx, 5.) < .5 ? 1. : 0.;                       // every fifth line is an index line
  line *= mix(.55, 1., major);
  float heat = clamp(F, 0., 1.);
  vec3 col = mode > 0. ? mix(ink, hot, smoothstep(.05, .7, heat)) : mode < 0. ? mix(ink, cold, smoothstep(.05, .7, heat)) : mix(ink, hot, .6);
  float a = line * (mode != 0. ? (.16 + .84 * smoothstep(.0, .6, heat)) : (.25 + .75 * F)) * alpha;
  a *= r < 1.02 ? 0. : fadeB;                                      // nothing on the pipe itself: the model sits there
  // a soft glow of the accent around the source
  float glow = (mode != 0. ? heat : F) * .16 * alpha * step(1., r);
  vec3 g = (mode < 0. ? cold : hot) * glow;
  o = vec4(col * a + g, a + glow * .6);
}`;

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

/**
 * Mounts the field on a canvas. Returns a small controller, or null without WebGL2.
 * opts: { levels, ins, alpha, ink, pointerEl, still }
 */
export function mountIso(canvas, opts = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ["res", "dpr", "t", "mode", "alpha", "ins", "levels", "src", "ptr", "hot", "cold", "ink", "mask", "mask2", "mrect", "mrect2", "hasMask", "mmix"]) U[n] = gl.getUniformLocation(prog, n);

  const S = { mode: 1, alpha: opts.alpha ?? 1, ins: opts.ins ?? 1, levels: opts.levels ?? 16, src: [0, 0, 0], hot: hex("#eb5b56"), cold: hex("#3d8fdc"), ink: hex(opts.ink || "#7fa3b2") };
  const target = { ...S };
  const trail = []; // {x, y, born, w}
  let W = 0, H = 0, dpr = 1, raf = 0, visible = false, t0 = performance.now(), lastPush = 0, hasMask = 0, mmix = 0, mmixTo = 0;
  const tex = [null, null];
  const still = opts.still ?? matchMedia("(prefers-reduced-motion: reduce)").matches;

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 1.75);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (still) draw(performance.now());
  };

  function draw(now) {
    const t = (now - t0) / 1000;
    // ease toward targets: mode changes cross over instead of jumping
    S.alpha += (target.alpha - S.alpha) * .08;
    S.ins += (target.ins - S.ins) * .06;
    S.mode = target.mode; // discrete, but the canvas fades (CSS) when it changes
    for (let i = 0; i < 3; i++) { S.hot[i] += (target.hot[i] - S.hot[i]) * .1; S.cold[i] += (target.cold[i] - S.cold[i]) * .1; }
    gl.uniform2f(U.res, W, H); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.t, t);
    gl.uniform1f(U.mode, S.mode); gl.uniform1f(U.alpha, S.alpha); gl.uniform1f(U.ins, S.ins); gl.uniform1f(U.levels, S.levels);
    gl.uniform3f(U.src, ...S.src);
    const flat = new Float32Array(24);
    for (let i = 0; i < 6; i++) {
      const q = trail[i]; if (!q) continue;
      flat.set([q.x, q.y, (now - q.born) / 1000, q.w], i * 4);
    }
    gl.uniform4fv(U.ptr, flat);
    gl.uniform3f(U.hot, ...S.hot); gl.uniform3f(U.cold, ...S.cold); gl.uniform3f(U.ink, ...S.ink);
    mmix += (mmixTo - mmix) * .07;
    gl.uniform1f(U.hasMask, hasMask); gl.uniform1f(U.mmix, mmix);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const loop = (now) => { raf = 0; if (!visible) return; draw(now); raf = requestAnimationFrame(loop); };
  const start = () => { if (!raf && !still) raf = requestAnimationFrame(loop); };

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { rootMargin: "60px" }).observe(canvas);
  document.addEventListener("visibilitychange", () => { visible = !document.hidden && canvas.getBoundingClientRect().bottom > 0; if (visible) start(); });
  resize();
  requestAnimationFrame(() => canvas.classList.add("on"));

  // the pointer: a warm hand. Positions are relative to the canvas.
  const host = opts.pointerEl || canvas;
  const push = (x, y, w) => { trail.unshift({ x, y, born: performance.now(), w }); trail.length = Math.min(trail.length, 6); };
  host.addEventListener("pointermove", (e) => {
    const now = performance.now(); if (now - lastPush < 45) return; lastPush = now;
    const r = canvas.getBoundingClientRect(); push(e.clientX - r.left, e.clientY - r.top, e.pointerType === "mouse" ? 1 : .8);
    if (still) draw(now);
  }, { passive: true });
  host.addEventListener("pointerdown", (e) => { const r = canvas.getBoundingClientRect(); push(e.clientX - r.left, e.clientY - r.top, 1.6); }, { passive: true });

  return {
    setMode(m, accent) { target.mode = m; if (accent) { if (m < 0) target.cold = hex(accent); else target.hot = hex(accent); } if (still) draw(performance.now()); },
    setSource(x, y, r) { S.src = [x, y, r]; if (still) draw(performance.now()); },
    setAlpha(a) { target.alpha = a; },
    setInk(h) { S.ink = hex(h); target.ink = S.ink; if (still) draw(performance.now()); },
    setIns(v) { target.ins = v; },
    /** the field at a point, in 0..1, without the drift: what the readout shows */
    sample(x, y) {
      const [sx, sy, sr] = S.src; if (!sr) return 0;
      const r = Math.hypot(x - sx, y - sy) / sr;
      return r < 1 ? 1 : Math.exp(-(r - 1) * (.45 + 1.75 * S.ins)) * (.75 - .2 * S.ins);
    },
    /** a silhouette that gives off heat: { data: Float32Array 0..1, w, h }, already blurred; rect in css px relative
        to the canvas. Uploaded as half floats, so the faint outer lines stay smooth. A second call fades over. */
    setMask(m, rect) {
      const up = (slot) => {
        tex[slot] ||= gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, tex[slot]);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, m.w, m.h, 0, gl.RED, gl.FLOAT, m.data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      };
      if (!hasMask) { up(0); up(1); gl.uniform1i(U.mask, 0); gl.uniform1i(U.mask2, 1); hasMask = 1; } // both slots start as the first person
      else { const slot = mmixTo > .5 ? 0 : 1; up(slot); mmixTo = slot; }
      this.setMaskRect(rect);
    },
    setMaskRect(rect) { gl.uniform4f(U.mrect, rect.x, rect.y, rect.w, rect.h); gl.uniform4f(U.mrect2, rect.x, rect.y, rect.w, rect.h); },
    redraw() { draw(performance.now()); },
  };
}
