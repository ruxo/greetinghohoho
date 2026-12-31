/* The pop-up card in real 3D (Three.js).
 *
 * Every piece of the card is painted from the design's SVG onto canvases (svgcanvas.js):
 *  - art:      the colours you see
 *  - finish:   R = relief, G = roughness, B = metalness (gold foil is metal, paper is not)
 *  - rainbow:  where the thin-film rainbow sheen goes (mosaic, ornaments, candy)
 *  - glow:     windows, bulbs, the sun and moon, which light up and twinkle
 * Each standing piece is cut out by tracing the outline of its painting and extruding it
 * into a thin card, hinged on the floor so it swings up as the card opens.
 *
 * Built into js/scene3d.js by build3d/build.sh. It registers Greeting.scene3d with the same
 * calls as the flat scene (create, setCard, open, close, toggle, isOpen, jump, destroy). */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { drawSvg } from "./svgcanvas.js";

const G = (window.Greeting = window.Greeting || {});
const PX = 2;          // canvas pixels per card pixel
const U = 0.01;        // world units per card pixel
const T = 0.03;        // paper thickness
const FLOOR_Y = T + 0.0006;
const SIGN_ROOM = 0.075; // between the floor and the back wall's hinge, for the sign and its lights
const PAPER = "#fdf8ee";

// Which colours in each design get which finish. Foil is glittery; polished is smooth gold
// with a few star-shaped sparkles that flare and fade on it.
const FINISH = {
  forest: { foil: ["#f2c94c", "#e9b94a", "#e9c46a"], holo: ["#c8323a"], glow: ["#ffd36b", "#fbe7a1", "#fff8e0"] },
  gingerbread: { foil: ["#ffd166", "#f6d38a", "#f2c14e"], holo: ["#e05a6b", "#5fbf9f", "#8fb3f0"], glow: ["#f3c26b", "#ffd98a", "#ffd166"] },
  tuktuk: { foil: ["#ffd166", "#f2c14e"], holo: ["#ff5c8a", "#7ee0d2", "#ff8c42", "#ff7eb6"], glow: ["#f6d26b", "#fff4c2", "#fff8e0"] },
  temple: { foil: ["#f0b23c", "#ffd36e", "#c98a1e", "#c9a24a", "#e0b14a", "#fff0b8"], holo: ["#eef2f8", "#c9d8ee", "#3f6fb5", "#2e4e86", "#2f7d5b"], glow: ["#ffe8a6", "#fff2c4"] },
  riverfront: { foil: ["#efbc6d", "#b98564"], holo: ["#80a7ca", "#497f98"], glow: ["#fff1b8", "#c79563"] },
  lanna: { foil: ["#e3a93c"], polished: ["#e6b04a"], holo: [], glow: ["#ffb95a"] },
  chiangmai: { foil: ["#e3b04b"], polished: ["#e6b04a"], holo: [], glow: ["#ffbe62"] },
  "chiangmai-real": { foil: ["#e3b04b"], polished: ["#e6b04a"], holo: [], glow: ["#ffbe62"] },
  "mountain-road": { foil: ["#f0c14b"], holo: [], glow: [] },
  ayutthaya: { foil: ["#f0c56c"], holo: [], glow: ["#ffd08a"] },
  sathorn: { foil: ["#f2b872"], holo: [], glow: ["#ffc46b"] },
  seaside: { foil: ["#f3cf7a"], holo: [], glow: [] },
};
// Polished stays under half metal, which also keeps it out of the glitter in paperMaterial.
const FIN_PAPER = "rgb(110,235,0)", FIN_FOIL = "rgb(190,80,255)", FIN_POLISHED = "rgb(110,95,105)", FIN_HOLO = "rgb(150,40,140)";

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const still = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const norm = (c) => (c || "").trim().toLowerCase();

// ---------- painting the SVGs ----------
const parser = new DOMParser();
const parse = (svgText) => parser.parseFromString(svgText, "image/svg+xml").documentElement;

/* Repaint an SVG: map(colour) gives the new colour for a shape, or null to paint it `rest`.
 * Shapes are never dropped, so whatever is in front still covers what is behind. */
function recolor(svgText, map, rest, keepOpacity) {
  const root = parse(svgText);
  root.querySelectorAll("defs, image").forEach((d) => d.remove());
  let hits = 0;
  root.querySelectorAll("*").forEach((el) => {
    for (const attr of ["fill", "stroke"]) {
      if (!el.hasAttribute(attr)) {
        if (attr === "fill" && /^(path|rect|circle|ellipse|polygon)$/.test(el.nodeName) && !el.closest("[fill]")) el.setAttribute("fill", rest);
        continue;
      }
      const c = norm(el.getAttribute(attr));
      if (c === "none") continue;
      const m = map(c);
      if (m) hits++;
      el.setAttribute(attr, m || rest);
    }
    if (!keepOpacity) el.removeAttribute("opacity");
  });
  return { root, hits };
}

function paint(root, w, h, scale = PX, images = new Map()) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  drawSvg(root, c, images);
  return c;
}

const artImages = new Map(); // url -> the loaded picture (promise), or null when it is unavailable

/* The pictures an SVG uses, by href. Without a picture, the art keeps its base colour there. */
async function loadArtImages(root) {
  const urls = new Set(Array.from(root.querySelectorAll("image"), (image) => image.getAttribute("href")));
  return new Map(await Promise.all(Array.from(urls, async (url) => {
    if (!artImages.has(url)) artImages.set(url, loadImage(url));
    const img = await artImages.get(url);
    if (!img) artImages.delete(url); // the next painting tries again
    return [url, img];
  })));
}

/* The canvases for one piece of art. `gold` is white where the finish is polished gold. */
async function paintSet(svgText, w, h, spec, scale) {
  const [foil, polished, holo, glow] = [spec.foil, spec.polished || [], spec.holo, spec.glow].map((list) => new Set(list.map(norm)));
  const fin = recolor(svgText, (c) => (foil.has(c) ? FIN_FOIL : polished.has(c) ? FIN_POLISHED : holo.has(c) ? FIN_HOLO : null), FIN_PAPER).root;
  const iri = recolor(svgText, (c) => (holo.has(c) ? "#fff" : null), "#000");
  const emi = recolor(svgText, (c) => (glow.has(c) ? c : null), "#000", true);
  const gold = recolor(svgText, (c) => (polished.has(c) ? "#fff" : null), "#000");
  const art = parse(svgText), images = await loadArtImages(art);
  return {
    art: paint(art, w, h, scale, images),
    fin: paint(fin, w, h, scale),
    iri: iri.hits ? paint(iri.root, w, h, scale) : null,
    emi: emi.hits ? paint(emi.root, w, h, scale) : null,
    gold: gold.hits ? paint(gold.root, w, h, scale) : null,
  };
}

function tex(canvas, srgb, renderer) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}

// ---------- shared textures made once ----------
let grainTex = null, woodTex = null, flakeTex = null;
function grainNormal() {
  if (grainTex) return grainTex;
  const n = 256, c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d"), img = x.createImageData(n, n);
  // height field: noise plus fibres, turned into a normal map
  const hgt = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) hgt[i] = Math.random();
  for (let f = 0; f < 900; f++) {
    let px = Math.random() * n, py = Math.random() * n;
    const a = Math.random() * Math.PI * 2, len = 6 + Math.random() * 20, s = Math.random() < 0.5 ? 0.9 : -0.6;
    for (let k = 0; k < len; k++) {
      px = (px + Math.cos(a) + n) % n; py = (py + Math.sin(a) + n) % n;
      hgt[(py | 0) * n + (px | 0)] += s;
    }
  }
  // soften
  const sm = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    let s = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += hgt[((y + dy + n) % n) * n + ((xx + dx + n) % n)];
    sm[y * n + xx] = s / 9;
  }
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    const l = sm[y * n + ((xx - 1 + n) % n)], r = sm[y * n + ((xx + 1) % n)], u = sm[((y - 1 + n) % n) * n + xx], d = sm[((y + 1) % n) * n + xx];
    const nx = (l - r) * 1.2, ny = (u - d) * 1.2, nz = 1, len = Math.hypot(nx, ny, nz);
    const i = (y * n + xx) * 4;
    img.data[i] = (nx / len * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  grainTex = new THREE.CanvasTexture(c);
  grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  return grainTex;
}
function wood() {
  if (woodTex) return woodTex;
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 1024;
  const x = c.getContext("2d");
  x.fillStyle = "#4a2c1c"; x.fillRect(0, 0, 1024, 1024);
  const planks = 8;
  for (let p = 0; p < planks; p++) {
    const x0 = (p * 1024) / planks, hue = 20 + Math.random() * 8, l = 18 + Math.random() * 8;
    x.fillStyle = `hsl(${hue} 45% ${l}%)`; x.fillRect(x0, 0, 1024 / planks, 1024);
    for (let g = 0; g < 70; g++) {
      x.strokeStyle = `hsla(${hue} 50% ${l + (Math.random() - 0.5) * 12}% / 0.5)`;
      x.lineWidth = 0.5 + Math.random() * 2;
      const gx = x0 + Math.random() * (1024 / planks);
      x.beginPath(); x.moveTo(gx, 0);
      for (let y = 0; y <= 1024; y += 64) x.lineTo(gx + Math.sin(y / 120 + g) * 3, y);
      x.stroke();
    }
    x.fillStyle = "rgba(0,0,0,0.55)"; x.fillRect(x0, 0, 3, 1024);
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(3, 3);
  return woodTex;
}
function flake() {
  if (flakeTex) return flakeTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.4, "rgba(255,255,255,0.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  flakeTex = new THREE.CanvasTexture(c);
  return flakeTex;
}

// ---------- cutting out a piece: trace its outline ----------
/* Marching squares over a coarse grid of the painting's alpha, giving closed outlines
 * in canvas pixels. Outer outlines only (holes are left to the alpha test). */
function traceOutlines(canvas, cell) {
  const w = canvas.width, h = canvas.height;
  const data = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
  const g = new Uint8Array(gw * gh);
  for (let gy = 1; gy < gh - 1; gy++) for (let gx = 1; gx < gw - 1; gx++) {
    let on = 0;
    for (let y = (gy - 1) * cell; y < Math.min(h, gy * cell) && !on; y += 2)
      for (let xx = (gx - 1) * cell; xx < Math.min(w, gx * cell); xx += 2)
        if (data[(y * w + xx) * 4 + 3] > 24) { on = 1; break; }
    g[gy * gw + gx] = on;
  }
  // grow by one cell so the cut sits just outside the painted edge
  const d = new Uint8Array(g);
  for (let gy = 1; gy < gh - 1; gy++) for (let gx = 1; gx < gw - 1; gx++)
    if (!g[gy * gw + gx] && (g[gy * gw + gx - 1] || g[gy * gw + gx + 1] || g[(gy - 1) * gw + gx] || g[(gy + 1) * gw + gx])) d[gy * gw + gx] = 1;
  const at = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? 0 : d[y * gw + x]);
  // edges between corner points; corner (x,y) sits at the top-left of cell (x,y)
  const next = new Map();
  const key = (x, y) => x + "," + y;
  for (let y = 0; y <= gh; y++) for (let x = 0; x <= gw; x++) {
    // walk with the filled side on the right: horizontal and vertical boundary edges
    if (at(x, y) && !at(x, y - 1)) next.set(key(x, y) + ">", [x + 1, y]);        // top edge, going right
    if (at(x, y) && !at(x, y + 1)) next.set(key(x + 1, y + 1) + "<", [x, y + 1]); // bottom edge, going left
    if (at(x, y) && !at(x - 1, y)) next.set(key(x, y + 1) + "^", [x, y]);        // left edge, going up
    if (at(x, y) && !at(x + 1, y)) next.set(key(x + 1, y) + "v", [x + 1, y + 1]);// right edge, going down
  }
  // index edges by start point
  const byStart = new Map();
  for (const [k, end] of next) {
    const start = k.slice(0, -1);
    if (!byStart.has(start)) byStart.set(start, []);
    byStart.get(start).push(end);
  }
  const loops = [];
  const used = new Set();
  for (const [start, ends] of byStart) {
    for (let ei = 0; ei < ends.length; ei++) {
      const id = start + "#" + ei;
      if (used.has(id)) continue;
      const loop = [];
      let cur = start, curIdx = ei, guard = 0;
      while (guard++ < 200000) {
        const id2 = cur + "#" + curIdx;
        if (used.has(id2)) break;
        used.add(id2);
        const [sx, sy] = cur.split(",").map(Number);
        loop.push([sx, sy]);
        const end = byStart.get(cur)[curIdx];
        cur = key(end[0], end[1]);
        const opts = byStart.get(cur);
        if (!opts) break;
        curIdx = opts.findIndex((_, i) => !used.has(cur + "#" + i));
        if (curIdx < 0) break;
      }
      if (loop.length > 3) loops.push(loop);
    }
  }
  return { loops, cell, gw, gh };
}

function area(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; }
  return a / 2;
}
function simplify(pts, eps) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      // closed loops start and end on the same point: measure from that point instead
      const d = dx === 0 && dy === 0 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / l;
      if (d > md) { md = d; mi = i; }
    }
    if (md > eps && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/* Outlines -> THREE shapes in world units: x across the piece centred on 0, y up from its fold. */
function cutShapes(canvas, wPx, hPx) {
  const cell = 3;
  const { loops } = traceOutlines(canvas, cell);
  const s = cell / PX; // card px per grid step
  const shapes = [];
  for (const loop of loops) {
    const a = area(loop);
    if (a <= 0 || Math.abs(a) < 6) continue; // holes and crumbs
    const pts = simplify(loop.concat([loop[0]]), 0.8).slice(0, -1);
    if (pts.length < 3) continue;
    const shape = new THREE.Shape();
    // The last grid cell may extend beyond the artwork's fold or side edge.
    pts.forEach(([gx, gy], i) => {
      const x = (Math.min((gx - 1) * s, wPx) - wPx / 2) * U;
      const y = (hPx - Math.min((gy - 1) * s, hPx)) * U;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    });
    shapes.push(shape);
  }
  return shapes;
}

// ---------- materials ----------
function paperMaterial(set, renderer, time, opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    map: tex(set.art, true, renderer),
    roughness: 1, metalness: 1,
    roughnessMap: tex(set.fin, false, renderer),
    metalnessMap: null, bumpMap: null,
    normalMap: grainNormal(), normalScale: new THREE.Vector2(0.35, 0.35),
    sheen: 0.12, sheenRoughness: 0.85, sheenColor: new THREE.Color(1, 1, 1),
    alphaTest: opts.alphaTest || 0,
    side: THREE.FrontSide,
  });
  m.metalnessMap = m.roughnessMap;
  m.bumpMap = m.roughnessMap;
  m.bumpScale = 1.1;
  m.normalMap.repeat.set(opts.grainRepeat || 3, opts.grainRepeat || 3);
  if (set.iri) {
    m.iridescence = 1;
    m.iridescenceMap = tex(set.iri, false, renderer);
    m.iridescenceIOR = 1.7;
    m.iridescenceThicknessRange = [180, 700];
  }
  if (set.emi) {
    m.emissive = new THREE.Color(1, 1, 1);
    m.emissiveMap = tex(set.emi, true, renderer);
    m.emissiveIntensity = 2.6;
  }
  // Glitter: where the finish map says metal with some roughness, scatter the normal in
  // tiny cells that change a few times a second, so points of light flash as you move.
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.fragmentShader = "uniform float uTime;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#ifdef USE_METALNESSMAP
{
  vec4 fm = texture2D(metalnessMap, vMetalnessMapUv);
  float gl = step(0.5, fm.b) * smoothstep(0.2, 0.45, fm.g);
  vec2 cell = floor(vMetalnessMapUv * vec2(700.0, 520.0));
  float h = fract(sin(dot(cell + floor(uTime * 2.5) * 0.37, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 rnd = vec3(fract(h * 13.17) - 0.5, fract(h * 71.73) - 0.5, 0.25);
  normal = normalize(normal + gl * step(0.55, h) * rnd * 2.2);
}
#endif`);
  };
  m.userData.twinkle = !!set.emi;
  return m;
}

/* The soft shadow of a sign: its outline in black, blurred, with room around it for the blur. */
const SIGN_BLUR = 14; // card pixels
function signShadowCanvas(art, signWidth) {
  const k = art.width / signWidth, c = document.createElement("canvas"), pad = SIGN_BLUR * k;
  c.width = art.width + 2 * pad; c.height = art.height + 2 * pad;
  const x = c.getContext("2d");
  x.shadowColor = "#0a0d24"; x.shadowBlur = pad;
  x.shadowOffsetX = c.width; // the sign itself is drawn out of sight: only its shadow lands here
  x.drawImage(art, pad - c.width, pad);
  return c;
}

// ---------- golden sparkles ----------
/* Places for sparkles on a piece's polished gold, in card pixels: spread out, and on the
 * brighter parts of the painting, where a real glint would sit. */
function sparkleSpots(set, wPx, hPx) {
  const { width: w, height: h } = set.gold;
  const gold = set.gold.getContext("2d").getImageData(0, 0, w, h).data;
  const art = set.art.getContext("2d").getImageData(0, 0, w, h).data;
  const candidates = [];
  for (let i = 0; i < 1500; i++) {
    const x = (Math.random() * w) | 0, y = (Math.random() * h) | 0, at = (y * w + x) * 4;
    const golden = art[at] > art[at + 1] * 1.1 && art[at] > art[at + 2] * 1.6; // not the stone or grass in the same cut-out
    if (golden && gold[at] > 200 && gold[at + 3] > 200) candidates.push({ x: x * wPx / w, y: y * hPx / h, light: art[at] + art[at + 1] + art[at + 2] });
  }
  const middle = candidates.map((c) => c.light).sort((a, b) => a - b)[candidates.length >> 1];
  const spots = [];
  for (const c of candidates) {
    if (c.light >= middle && spots.every((s) => Math.hypot(s.x - c.x, s.y - c.y) > 12)) spots.push(c);
  }
  return spots;
}

/* Four-pointed golden stars standing just in front of a piece. Each one flares for a moment,
 * then stays dark for a few seconds, so only a handful shine at once. */
function sparkles(spots, wPx, hPx, uniforms) {
  const position = [], seed = [];
  for (const s of spots) {
    position.push((s.x - wPx / 2) * U, (hPx - s.y) * U, 0);
    seed.push(Math.random(), Math.random(), Math.random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute("seed", new THREE.Float32BufferAttribute(seed, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
uniform float uTime, uHeight, uOpen;
attribute vec3 seed;
varying float vLight, vTurn;
void main() {
  float cycle = fract(uTime / (3.2 + seed.y * 3.6) + seed.x);
  float flare = cycle < 0.24 ? pow(sin(cycle / 0.24 * 3.14159), 2.0) : 0.0;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float facing = dot(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), normalize(-mv.xyz));
  vLight = flare * uOpen * smoothstep(0.05, 0.35, facing);
  vTurn = (seed.z - 0.5) * 0.5 + (cycle - 0.12) * 1.6;
  mv.xyz *= 1.0 - 0.15 / length(mv.xyz); // towards the eye, so the paper does not cut the rays
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vLight > 0.0 ? (0.26 + seed.z * 0.26) * (0.45 + 0.55 * flare) * projectionMatrix[1][1] * uHeight * 0.5 / -mv.z : 0.0;
}`,
    fragmentShader: `
varying float vLight, vTurn;
void main() {
  if (vLight <= 0.0) discard;
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * p;
  float r = length(p);
  vec2 a = abs(p);
  float fade = pow(max(0.0, 1.0 - r), 1.6);
  float rays = (exp(-a.x * 34.0) + exp(-a.y * 34.0)) * fade;
  float core = exp(-r * r * 60.0), halo = exp(-r * r * 9.0) * fade * 0.28;
  vec3 color = vec3(1.0, 0.56, 0.1) * (rays * 1.9 + halo) + vec3(1.0, 0.78, 0.34) * core * 2.0;
  gl_FragColor = vec4(color * vLight, 1.0);
}`,
  });
  const points = new THREE.Points(geo, mat);
  points.raycast = () => {}; // a click goes through to the card behind
  return points;
}

// ---------- fireworks ----------
const SHELL = { rise: 0.9, burn: 3, rays: 66, trail: 28 }; // seconds, and points per ray
// When each shell goes up again, and how far into that wait it starts.
const shellTimes = (i) => ({ period: 5.1 + (i * 0.37) % 1.9, phase: (i * 0.618) % 1 });

/* Shells that climb from behind the skyline and burst in front of the back wall, over and over. Every ray of a
 * burst is a line of points. Each one lights up as the ray reaches it and then fades, which leaves a streak that
 * bends down at its end.
 * `bursts` is the design's list: places in card pixels on the wall, from its top left corner. */
function fireworks(bursts, wPx, hPx, uniforms) {
  const origin = [], from = [], dir = [], tint = [], info = [], kind = [];
  const color = new THREE.Color();
  bursts.forEach((b, i) => {
    const { period, phase } = shellTimes(i), r = b.r * U;
    const at = [(b.x - wPx / 2) * U, (hPx - b.y) * U, b.lift * U];
    const start = [clamp(at[0] * 0.75, -wPx * U * 0.42, wPx * U * 0.42), 0.7, 0.06];
    color.set(b.color);
    // `along` is how far out on its ray a point of the burst sits, or how far behind the climbing shell.
    const add = (d, along, seed, k) => {
      origin.push(...at); from.push(...start); dir.push(...d); tint.push(color.r, color.g, color.b);
      info.push(period, phase, along, seed); kind.push(k, r);
    };
    for (let ray = 0; ray < SHELL.rays; ray++) {
      // even over a ball, which is flattened towards the wall
      const y = 1 - 2 * (ray + 0.5) / SHELL.rays, a = ray * 2.39996 + i, flat = Math.sqrt(1 - y * y), long = r * (0.74 + Math.random() * 0.26), seed = Math.random();
      const d = [Math.cos(a) * flat * long, y * long, Math.sin(a) * flat * long * 0.3];
      for (let k = 0; k < SHELL.trail; k++) add(d, (k + 1) / SHELL.trail, seed, 0);
    }
    for (let k = 0; k < 16; k++) add([0, 0, 0], k / 16, Math.random(), 1); // the climbing shell
    add([0, 0, 0], 0, 0, 2); // the flash as it bursts
  });
  const geo = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", origin, 3], ["from", from, 3], ["dir", dir, 3], ["tint", tint, 3], ["info", info, 4], ["kind", kind, 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
uniform float uFire, uHeight, uOpen;
attribute vec3 from, dir, tint;
attribute vec4 info;
attribute vec2 kind;
varying vec3 vColor;
float hash(float v) { return fract(sin(v * 78.233) * 43758.5453); }
void main() {
  const float RISE = ${SHELL.rise.toFixed(2)}, BURN = ${SHELL.burn.toFixed(2)};
  float turn = uFire / info.x + info.y, shot = floor(turn), s = fract(turn) * info.x;
  float along = info.z, seed = info.w, r = kind.y, burnt = (s - RISE) / BURN;
  // every shot bursts a little to the side of the last one
  vec3 heart = position + vec3(hash(shot + info.y * 7.0) - 0.5, hash(shot * 1.7 + info.y * 3.0) - 0.5, 0.0) * r * 0.3;
  vec3 p = heart;
  float light = 0.0, size = 0.0;
  vColor = tint;
  if (kind.x < 0.5) {
    float age = s - RISE, since = age + log(1.0 - along * 0.95) / 2.6; // the ray slows down on its way out
    if (since > 0.0 && burnt < 1.0) {
      p += dir * along;
      p.y -= r * (0.17 * along * along * along + 0.035 * age * age * along);
      float glitter = mix(1.0, step(0.5, hash(seed * 91.0 + along * 57.0 + floor(uFire * 12.0))) * 1.8, smoothstep(0.4, 0.8, burnt));
      light = (0.85 * exp(-mix(2.6, 0.9, along) * since) + 0.9 * exp(-14.0 * since)) * (1.0 - burnt * burnt) * glitter;
      size = mix(0.034, 0.046, along);
      vColor = mix(vec3(1.0, 0.92, 0.78), tint, smoothstep(0.0, 0.25, since));
    }
  } else if (kind.x < 1.5) {
    float climb = (s - along * 0.26) / RISE;
    if (climb > 0.0 && climb < 1.0) {
      p = mix(from, heart, 1.0 - (1.0 - climb) * (1.0 - climb));
      p.x += (seed - 0.5) * 0.05 * along;
      light = (1.0 - along) * 0.8;
      size = mix(0.045, 0.02, along);
      vColor = vec3(1.0, 0.72, 0.36);
    }
  } else if (burnt > 0.0 && burnt < 0.3) {
    light = 0.75 * exp(-7.0 * (s - RISE));
    size = r * 1.5;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vColor *= light * uOpen;
  gl_PointSize = light > 0.0 ? max(1.0, size * projectionMatrix[1][1] * uHeight * 0.5 / -mv.z) : 0.0;
  if (light <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  gl_FragColor = vec4(vColor * pow(max(0.0, 1.0 - r), 1.5) * 1.5, 1.0);
}`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; // the shader moves the points
  points.raycast = () => {}; // a click goes through to the card behind
  return points;
}

/* Sets a lamp to the light that the shells burning at that time throw on the card. */
function lightFromFireworks(lamp, bursts, fire, open) {
  lamp.color.setRGB(0, 0, 0);
  const color = new THREE.Color();
  bursts.forEach((b, i) => {
    const { period, phase } = shellTimes(i), turn = fire / period + phase, age = (turn - Math.floor(turn)) * period - SHELL.rise;
    if (age > 0 && age < SHELL.burn) lamp.color.add(color.set(b.color).multiplyScalar(b.r / 150 * Math.exp(-1.7 * age)));
  });
  lamp.intensity = 13 * open;
}

const edgeMaterial = () => new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.92, metalness: 0 });

// ---------- the card text, drawn on a canvas ----------
const thaiRe = /[\u0E00-\u0E7F]/;
function tokens(text, lang) {
  const out = [];
  const seg = Intl.Segmenter ? new Intl.Segmenter(lang === "th" ? "th" : "en", { granularity: "word" }) : null;
  if (!seg) return text.split(/(\s+)/);
  for (const s of seg.segment(text)) out.push(s.segment);
  return out;
}
/* Wrap text to a width: Thai breaks between words (no spaces needed), English at spaces. */
function wrap(ctx, text, maxW, lang) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const tk of tokens(para, lang)) {
      let word = tk;
      if (line.trim() && ctx.measureText(line + word).width > maxW) {
        lines.push(line.trimEnd());
        line = "";
        word = tk.trimStart();
      }
      if (ctx.measureText(line + word).width <= maxW) { line += word; continue; }
      // a single word wider than the line: break it by letters
      for (const ch of Array.from(word)) {
        if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ""; }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
function when(card) {
  return G.scene && G.scene.formatWritten ? G.scene.formatWritten(card) : "";
}

const NOTE = { x: 34, y: 128, w: 452, h: 164, scale: 3 };
const noteBox = (design) => ({ ...NOTE, ...design.note });
async function drawNote(card, design, photo) {
  const { w, h, scale: k } = noteBox(design), palette = design.palette, c = document.createElement("canvas");
  c.width = w * k; c.height = h * k;
  const x = c.getContext("2d");
  const lang = card.lang === "th" ? "th" : "en";
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, "#fffdf6"); g.addColorStop(1, "#f6ecd6");
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "rgba(233,196,106,0.85)";
  x.save(); x.translate(c.width / 2, 4 * k); x.rotate(-0.03); x.fillRect(-32 * k, -6 * k, 64 * k, 14 * k); x.restore();
  let left = 16 * k;
  if (photo) {
    const pw = 108 * k, ph = 124 * k, px = 14 * k, py = (c.height - ph) / 2;
    x.save(); x.translate(px + pw / 2, py + ph / 2); x.rotate(-0.06);
    x.shadowColor = "rgba(0,0,0,0.3)"; x.shadowBlur = 8 * k; x.shadowOffsetY = 3 * k;
    x.fillStyle = "#fff"; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.shadowColor = "transparent";
    const s = Math.max(96 * k / photo.width, 96 * k / photo.height), sw = 96 * k / s, sh = 96 * k / s;
    x.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, -48 * k, -ph / 2 + 6 * k, 96 * k, 96 * k);
    x.restore();
    left = pw + 28 * k;
  }
  const boxW = c.width - left - 16 * k, boxH = c.height - 22 * k, top = 11 * k;
  const ink = palette.ink || "#1f2430";
  const blocks = [];
  const t = G.i18n.t;
  if (card.to) blocks.push({ text: t(lang, "dear", { to: card.to }), weight: 600, align: "left" });
  blocks.push({ text: card.message || "", weight: 400, align: "left" });
  if (card.from) blocks.push({ text: t(lang, "signed", { from: card.from }), weight: 600, align: "right" });
  const date = when(card);
  const lh = lang === "th" ? 1.6 : 1.38;
  // biggest size that fits
  let size = 26 * k, laid = null;
  for (let i = 0; i < 24; i++) {
    let total = 0;
    laid = blocks.map((b) => {
      x.font = `${b.weight} ${size}px Mali, Anuphan, sans-serif`;
      const lines = wrap(x, b.text, boxW, lang);
      total += lines.length * size * lh;
      return { ...b, lines };
    });
    if (date) total += size * 0.6 * 1.5;
    if (total <= boxH || size <= 9 * k) break;
    size *= 0.92;
  }
  let total = laid.reduce((s, b) => s + b.lines.length * size * lh, 0) + (date ? size * 0.9 : 0);
  let y = top + Math.max(0, (boxH - total) / 2) + size;
  x.fillStyle = ink;
  x.textBaseline = "alphabetic";
  for (const b of laid) {
    x.font = `${b.weight} ${size}px Mali, Anuphan, sans-serif`;
    x.textAlign = b.align;
    for (const ln of b.lines) { x.fillText(ln, b.align === "right" ? left + boxW : left, y); y += size * lh; }
  }
  if (date) {
    x.font = `400 ${size * 0.6}px Anuphan, sans-serif`;
    x.globalAlpha = 0.65; x.textAlign = "right";
    x.fillText(date, left + boxW, y - size * lh + size * 0.9);
    x.globalAlpha = 1;
  }
  return c;
}

/* Cover: the design's cover art with its title on top; the title is gold foil in the finish map. */
function drawCover(base, finBase, card, design) {
  const lang = card.lang === "th" ? "th" : "en";
  const t = G.i18n.t;
  const greeting = G.i18n.greetingText({ ...card, lang });
  const titleSize = card.year ? (lang === "th" ? 32 : 36) : (lang === "th" ? 34 : 40); // as in app.css
  const rise = card.year ? design.yearRise || 0 : 0;
  const art = document.createElement("canvas"), fin = document.createElement("canvas");
  art.width = fin.width = base.width; art.height = fin.height = base.height;
  const a = art.getContext("2d"), f = fin.getContext("2d");
  a.drawImage(base, 0, 0); f.drawImage(finBase, 0, 0);
  const cx = art.width / 2, k = PX;
  const lines = [
    { text: greeting.title, size: titleSize * k, weight: 600, y: (210 - rise) * k, foil: true },
    { text: greeting.subtitle, size: 19 * k, weight: 400, y: (246 - rise) * k },
  ];
  if (card.to) lines.push({ text: t(lang, "coverFor", { to: card.to }), size: 18 * k, weight: 400, y: 290 * k, rule: true });
  for (const L of lines) {
    for (const [ctx, fill] of [[a, design.coverInk], [f, L.foil ? FIN_FOIL : null]]) {
      if (!fill) continue;
      ctx.font = `${L.weight} ${L.size}px Mali, Anuphan, sans-serif`;
      ctx.textAlign = "center"; ctx.fillStyle = fill;
      let txt = L.text;
      while (ctx.measureText(txt).width > art.width - 100 * k && txt.length > 1) txt = txt.slice(0, -2) + "…";
      if (ctx === a) { ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowOffsetY = 2 * k; }
      ctx.fillText(txt, cx, L.y);
      ctx.shadowColor = "transparent";
      if (L.rule && ctx === a) { ctx.fillRect(cx - 80 * k, L.y - L.size - 4 * k, 160 * k, 1.5 * k); }
    }
  }
  return { art, fin };
}

async function fontsReady() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load("600 40px Mali", "Aกข"), document.fonts.load("400 40px Mali", "Aกข"),
      document.fonts.load("400 20px Anuphan", "Aกข"),
    ]);
  } catch (_) { /* draw with fallbacks */ }
}
function loadImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// ---------- the scene ----------
function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (_) { return false; }
}

function create(host, options) {
  const opt = Object.assign({ interactive: true, onToggle: null, onNote: null }, options);
  const W = G.designs.W, H = G.designs.H;
  const cutoutDepth = G.scene.cutoutThickness * U;
  host.classList.add("stage", "stage3d");
  host.textContent = "";

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.className = "gl";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#0a1b1b");
  scene.fog = new THREE.Fog("#0a1b1b", 12, 27);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

  // lights: a warm key lamp with soft shadows, a cool fill, and a little bounce
  scene.add(new THREE.HemisphereLight("#9fb4ff", "#3a2414", 0.35));
  const key = new THREE.DirectionalLight("#ffe2b8", 2);
  key.position.set(-3.2, 7.5, 6.5);
  key.target.position.set(0, 0.8, 1.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight("#9ddccd", 0.85);
  rim.position.set(4, 3, -3);
  scene.add(rim);
  const lamp = new THREE.PointLight("#ffb46a", 3.5, 9, 2);
  lamp.position.set(2.2, 2.6, 3.4);
  scene.add(lamp);

  // the table
  const table = new THREE.Mesh(new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ map: wood(), roughness: 0.62, metalness: 0.0, color: "#c9a68a" }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  // a string of fairy lights hanging behind the table
  const bulbN = 28;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffffff" }), bulbN);
  const bulbColors = ["#ffd49a", "#ffa964", "#ffe9bd", "#e98075", "#ffd49a", "#a0d5bd"];
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < bulbN; i++) {
    const t = i / (bulbN - 1), bx = -7 + t * 14, by = 4.4 - Math.sin(t * Math.PI * 3) ** 2 * 0.6;
    mtx.makeTranslation(bx, by, -4.5);
    bulbs.setMatrixAt(i, mtx);
    const color = new THREE.Color(bulbColors[i % bulbColors.length]);
    bulbs.setColorAt(i, color.multiplyScalar(1.9));
  }
  scene.add(bulbs);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => {
    const t = i / 39; return new THREE.Vector3(-7 + t * 14, 4.47 - Math.sin(t * Math.PI * 3) ** 2 * 0.6, -4.5);
  })), 80, 0.008, 4), new THREE.MeshBasicMaterial({ color: "#222" }));
  scene.add(wire);

  // snow
  const flakesN = small ? 220 : 420;
  const fpos = new Float32Array(flakesN * 3), fvel = new Float32Array(flakesN);
  for (let i = 0; i < flakesN; i++) {
    fpos[i * 3] = (Math.random() - 0.5) * 14; fpos[i * 3 + 1] = Math.random() * 7; fpos[i * 3 + 2] = (Math.random() - 0.5) * 12;
    fvel[i] = 0.25 + Math.random() * 0.5;
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute("position", new THREE.BufferAttribute(fpos, 3));
  const snow = new THREE.Points(fgeo, new THREE.PointsMaterial({ size: 0.07, map: flake(), transparent: true, depthWrite: false, opacity: 0.85 }));
  scene.add(snow);

  // post: bloom for the lights, a soft vignette, tone mapping
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.32, 1.25);
  composer.addPass(bloom);
  const vignette = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uAmount: { value: 0.9 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform sampler2D tDiffuse; uniform float uAmount; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float d = distance(vUv, vec2(0.5, 0.48)); c.rgb *= 1.0 - smoothstep(0.25, 0.85, d) * uAmount * 0.85; gl_FragColor = c; }",
  });
  composer.addPass(vignette);
  composer.addPass(new OutputPass());

  const time = { value: 0 };
  const sparkle = { uTime: time, uHeight: { value: 1 }, uOpen: { value: 0 } };
  // The fireworks have their own clock: with reduced motion it stands still while several shells are open.
  const fire = { uFire: { value: 58.4 }, uHeight: sparkle.uHeight, uOpen: sparkle.uOpen };
  const state = { p: 0, from: 0, to: 0, t0: 0, dur: 1800, raf: 0, token: 0, card: null, alive: true };
  const pose = { yaw: 0, pitch: 0 };
  const turntable = new THREE.Group();
  turntable.position.z = H * U / 2;
  scene.add(turntable);
  const sign = G.marquee;
  const signGeometry = new THREE.PlaneGeometry(sign.width * U, sign.height * U);
  const signShadowGeometry = new THREE.PlaneGeometry((sign.width + 2 * SIGN_BLUR) * U, (sign.height + 2 * SIGN_BLUR) * U);
  const lampGeometry = new THREE.SphereGeometry(0.029, 12, 8);
  const lampMaterial = new THREE.MeshBasicMaterial();
  const lampColor = new THREE.Color("#ffdc9d");
  const glowColor = new THREE.Color();
  const cache = new Map(); // design id -> built group (promise)
  let active = null;       // { group, parts }

  // ---- build one design's card ----
  function buildDesign(id) {
    if (cache.has(id)) return cache.get(id);
    const job = (async () => {
      const design = G.designs.make(id);
      const spec = FINISH[id] || { foil: [], holo: [], glow: [] };
      const group = new THREE.Group();
      group.position.z = -turntable.position.z;
      const edge = edgeMaterial();

      // floor
      const base = new THREE.Mesh(new THREE.BoxGeometry(W * U, T, H * U), edge);
      base.position.set(0, T / 2, (H * U) / 2);
      base.castShadow = true; base.receiveShadow = true;
      group.add(base);
      const floorSet = await paintSet(design.floor, W, H, spec);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * U, H * U), paperMaterial(floorSet, renderer, time, { grainRepeat: 4 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, FLOOR_Y, (H * U) / 2);
      floor.receiveShadow = true;
      group.add(floor);

      // back panel on its hinge
      const backPivot = new THREE.Group();
      group.add(backPivot);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(W * U, H * U, T), edge);
      panel.position.set(0, (H * U) / 2, -T / 2);
      panel.castShadow = true; panel.receiveShadow = true;
      backPivot.add(panel);
      const backSet = await paintSet(design.backdrop, W, H, spec);
      const inside = new THREE.Mesh(new THREE.PlaneGeometry(W * U, H * U), paperMaterial(backSet, renderer, time, { grainRepeat: 4 }));
      inside.position.set(0, (H * U) / 2, 0.0006);
      inside.receiveShadow = true;
      backPivot.add(inside);

      const signMat = new THREE.MeshBasicMaterial({ alphaTest: 0.5 });
      const signFace = new THREE.Mesh(signGeometry, signMat);
      signFace.position.set(0, (H - sign.top - sign.height / 2) * U, 0.031);
      // a lifted sign leaves a soft shadow on the wall and the note behind it
      let signShadow = null;
      if (sign.liftFor(id, 1)) {
        signShadow = new THREE.Mesh(signShadowGeometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
        signShadow.visible = false;
        signShadow.raycast = () => {}; // a click goes through to the note
        backPivot.add(signShadow);
      }
      backPivot.add(signFace);
      const bulbPositions = sign.bulbsFor(id);
      const signBulbs = new THREE.InstancedMesh(lampGeometry, lampMaterial, bulbPositions.length);
      bulbPositions.forEach(([x, y], i) => {
        signBulbs.setMatrixAt(i, mtx.makeTranslation((x - sign.width / 2) * U, (sign.height / 2 - y) * U, 0.014));
        signBulbs.setColorAt(i, glowColor.copy(lampColor).multiplyScalar(2.2));
      });
      signFace.add(signBulbs);
      const coverSet = await paintSet(design.cover, W, H, spec);
      const coverMat = paperMaterial(coverSet, renderer, time, { grainRepeat: 4 });
      const cover = new THREE.Mesh(new THREE.PlaneGeometry(W * U, H * U), coverMat);
      cover.rotation.x = Math.PI; // faces out of the back, drawn upside down so it reads right when shut
      cover.position.set(0, (H * U) / 2, -T - 0.0006);
      backPivot.add(cover);

      // The spine closes the step from the table up to the hinge. It is one unit high and apply() stretches
      // it; its faces mirror the strip of artwork that meets them at the hinge.
      const spine = new THREE.Group();
      const spineBox = new THREE.BoxGeometry(W * U, 1, T);
      for (let i = 8; i < 12; i++) spineBox.attributes.uv.setY(i, 1 - spineBox.attributes.uv.getY(i) / H); // the top, seen behind a shut lid
      const spineCore = new THREE.Mesh(spineBox, [edge, edge, coverMat, edge, edge, edge]);
      spineCore.position.set(0, 0.5, -T / 2);
      spineCore.castShadow = true; spineCore.receiveShadow = true;
      spine.add(spineCore);
      const strip = (T + SIGN_ROOM) / (H * U);
      for (const [mat, z, turn, artAt] of [[inside.material, 0.0006, 0, (v) => strip * (1 - v)], [coverMat, -T - 0.0006, Math.PI, (v) => 1 - strip * v]]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(W * U, 1), mat);
        const uv = face.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, artAt(uv.getY(i)));
        face.rotation.x = turn;
        face.position.set(0, 0.5, z);
        face.receiveShadow = true;
        spine.add(face);
      }
      group.add(spine);

      // the note with the message
      const noteMat = new THREE.MeshStandardMaterial({ color: "#ddd6c8", roughness: 0.9, metalness: 0, normalMap: grainNormal(), normalScale: new THREE.Vector2(0.25, 0.25) });
      const at = noteBox(design);
      const note = new THREE.Mesh(new THREE.BoxGeometry(at.w * U, at.h * U, 0.004), [edge, edge, edge, edge, noteMat, edge]);
      note.position.set((at.x + at.w / 2 - W / 2) * U, (H - at.y - at.h / 2) * U, 0.004);
      note.castShadow = true; note.receiveShadow = true;
      backPivot.add(note);

      // The card shows as soon as its panels are ready; the standing pieces join as each is cut.
      const layers = [];
      const built = { id, design, group, backPivot, spine, coverSet, coverMat, note, noteMat, signFace, signShadow, signBulbs, layers };
      signFace.visible = false;
      if (design.fireworks) {
        backPivot.add(fireworks(design.fireworks, W, H, fire));
        built.fireLamp = new THREE.PointLight("#000", 0, 9, 1.4);
        built.fireLamp.position.set(0, H * U * 1.05, H * U * 0.55);
        group.add(built.fireLamp);
      }
      built.layersDone = (async () => {
        // standing pieces
        for (let i = 0; i < design.layers.length; i++) {
          const L = design.layers[i];
          await new Promise((next) => setTimeout(next)); // lets the page draw a frame between two pieces
          const set = await paintSet(L.svg, L.w, L.h, spec);
          const shapes = cutShapes(set.art, L.w, L.h);
          if (!shapes.length) continue;
          const geo = new THREE.ExtrudeGeometry(shapes, { depth: cutoutDepth, bevelEnabled: false, curveSegments: 1 });
          // The lids come as one group per shape: back lid first, then the front. Give the back
          // lid plain paper, like the white back of a real cut-out.
          const groups = geo.groups.slice();
          geo.clearGroups();
          for (const gr of groups) {
            if (gr.materialIndex === 0) {
              const half = gr.count / 2;
              geo.addGroup(gr.start, half, 1);
              geo.addGroup(gr.start + half, half, 0);
            } else if (!design.fineEdges) geo.addGroup(gr.start, gr.count, 1); // the sides follow a coarse outline, which shows beside fine leaves
          }
          const pos = geo.attributes.position, uv = geo.attributes.uv;
          for (let v = 0; v < pos.count; v++) uv.setXY(v, (pos.getX(v) + (L.w * U) / 2) / (L.w * U), pos.getY(v) / (L.h * U));
          uv.needsUpdate = true;
          const face = paperMaterial(set, renderer, time, { alphaTest: 0.5, grainRepeat: Math.max(1, Math.round(L.w / 130)) });
          const mesh = new THREE.Mesh(geo, [face, edge]);
          mesh.castShadow = true; mesh.receiveShadow = true;
          mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: face.map, alphaTest: 0.5 });
          const pivot = new THREE.Group();
          pivot.position.x = (L.x - W / 2) * U;
          mesh.position.z = -cutoutDepth / 2;
          pivot.add(mesh);
          if (set.gold) {
            const stars = sparkles(sparkleSpots(set, L.w, L.h), L.w, L.h, sparkle);
            stars.position.z = cutoutDepth / 2;
            pivot.add(stars);
          }
          group.add(pivot);
          layers.push({ pivot, index: i, twinkle: face.userData.twinkle, mat: face, phase: Math.random() * 6.28 });
        }
      })().catch((e) => console.error(e));
      return built;
    })();
    cache.set(id, job);
    return job;
  }

  async function dress(built, card, token) {
    await fontsReady();
    const photo = await loadImage(card.photoUrl);
    if (token !== state.token) return;
    const signKey = [card.lang, card.greeting || "christmas", card.year || ""].join("/");
    if (built.signKey !== signKey) {
      const mat = built.signFace.material;
      const art = G.marquee.paint(document.createElement("canvas"), built.id, card);
      if (mat.map) mat.map.dispose();
      mat.map = tex(art, true, renderer);
      mat.needsUpdate = true;
      if (built.signShadow && !built.signShadow.material.map) { // the outline is the same for every greeting
        built.signShadow.material.map = tex(signShadowCanvas(art, sign.width), true, renderer);
        built.signShadow.material.needsUpdate = true;
      }
      built.signKey = signKey;
      built.signFace.visible = true;
    }
    const noteCanvas = await drawNote(card, built.design, photo);
    if (token !== state.token) return;
    if (built.noteMat.map) built.noteMat.map.dispose();
    built.noteMat.map = tex(noteCanvas, true, renderer);
    built.noteMat.needsUpdate = true;
    const cov = drawCover(built.coverSet.art, built.coverSet.fin, card, built.design);
    const m = built.coverMat;
    if (m.map) m.map.dispose();
    if (m.roughnessMap) m.roughnessMap.dispose();
    m.map = tex(cov.art, true, renderer);
    m.roughnessMap = m.metalnessMap = m.bumpMap = tex(cov.fin, false, renderer);
    m.needsUpdate = true;
  }

  async function setCard(card) {
    const token = ++state.token;
    state.card = card;
    let built;
    try { built = await buildDesign(card.design && G.designs.ids.includes(card.design) ? card.design : "forest"); }
    catch (e) { console.error(e); return; }
    if (token !== state.token || !state.alive) return;
    if (!active || active.id !== built.id) {
      if (active) turntable.remove(active.group);
      turntable.add(built.group);
      active = built;
    }
    await dress(built, card, token);
    apply();
  }

  // ---- camera framing ----
  const closedPose = { target: new THREE.Vector3(0, 0.2, (H * U) / 2), dir: new THREE.Vector3(0, 1, 0.62).normalize(), r: 3.15 };
  const openPose = { target: new THREE.Vector3(0, 1.35, 1.4), dir: new THREE.Vector3(0, 0.48, 1).normalize(), r: 3.6 };
  const tmpT = new THREE.Vector3(), tmpD = new THREE.Vector3();
  function baseElevation(e) {
    tmpD.lerpVectors(closedPose.dir, openPose.dir, e);
    return THREE.MathUtils.radToDeg(Math.atan2(tmpD.y, tmpD.z));
  }

  function placeCamera(e) {
    const aspect = camera.aspect;
    const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const r = closedPose.r + (openPose.r - closedPose.r) * e;
    const dist = (r / Math.sin(Math.min(vf, hf) / 2)) * (aspect < 0.8 ? 0.86 : 0.98);
    // Portrait framing backs the camera away. Keep the fog behind the card
    // so the extra distance does not darken the artwork on narrow screens.
    const fogOffset = Math.max(0, dist - 12);
    scene.fog.near = 12 + fogOffset;
    scene.fog.far = 27 + fogOffset;
    tmpT.lerpVectors(closedPose.target, openPose.target, e);
    const base = baseElevation(e);
    const elevation = THREE.MathUtils.degToRad(base + G.scene.pitchOffset(pose.pitch, 90 - base));
    tmpD.set(0, Math.sin(elevation), Math.cos(elevation));
    camera.up.set(0, tmpD.z, -tmpD.y);
    camera.position.copy(tmpT).addScaledVector(tmpD, dist);
    camera.lookAt(tmpT);
  }

  // ---- pose of the card for progress p ----
  function apply() {
    const p = state.p, e = ease(p);
    placeCamera(e);
    turntable.rotation.y = THREE.MathUtils.degToRad(pose.yaw);
    sparkle.uOpen.value = THREE.MathUtils.smoothstep(p, 0.7, 1); // dark while the card is folded
    if (!active) return;
    const fold = G.scene.foldCard(active.design.layers, p);
    active.backPivot.rotation.x = THREE.MathUtils.degToRad(fold.coverAngle);
    active.backPivot.position.y = active.spine.scale.y = T + SIGN_ROOM * fold.press + fold.coverLift * U;
    const lift = sign.liftFor(active.id, p), signY = H - sign.top - sign.height / 2;
    // Seen from above, a lifted sign slides down over the note: raise it a little to make up.
    active.signFace.position.set(0, (signY + lift * 0.25) * U, 0.031 * fold.press + lift * U);
    active.signFace.scale.z = fold.press;
    if (active.signShadow) {
      active.signShadow.visible = lift > 0.5 && active.signFace.visible;
      active.signShadow.material.opacity = 0.62 * Math.min(1, lift / 12);
      active.signShadow.position.set(lift * 0.42 * U, (signY - lift * 0.72) * U, 0.016);
    }
    for (const L of active.layers) {
      const { angle, depth, height } = fold.pieces[L.index];
      L.pivot.rotation.x = THREE.MathUtils.degToRad(angle);
      L.pivot.position.y = FLOOR_Y + height * U;
      L.pivot.position.z = depth * U;
      L.pivot.scale.z = fold.press;
    }
    host.classList.toggle("is-open", p > 0.5);
  }

  function frame(now) {
    if (!state.alive) return;
    state.raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - (state.last || now)) / 1000);
    state.last = now;
    if (state.t0) {
      const t = clamp((now - state.t0) / state.dur, 0, 1);
      state.p = state.from + (state.to - state.from) * t;
      if (t >= 1) state.t0 = 0;
    }
    time.value = now / 1000;
    if (!still()) fire.uFire.value = time.value;
    apply();
    if (active?.fireLamp) lightFromFireworks(active.fireLamp, active.design.fireworks, fire.uFire.value, fire.uOpen.value);
    if (!still()) {
      if (active && state.p > 0.25) {
        const lights = active.signBulbs;
        for (let i = 0; i < lights.count; i++) {
          const intensity = 2.2 + 0.55 * Math.cos(i * Math.PI / 4 - now / 380);
          lights.setColorAt(i, glowColor.copy(lampColor).multiplyScalar(intensity));
        }
        lights.instanceColor.needsUpdate = true;
      }
      if (active) for (const L of active.layers) if (L.twinkle) L.mat.emissiveIntensity = 2.3 + Math.sin(now / 700 + L.phase) * 0.6 + Math.sin(now / 230 + L.phase * 3) * 0.2;
      for (let i = 0; i < flakesN; i++) {
        fpos[i * 3 + 1] -= fvel[i] * dt;
        fpos[i * 3] += Math.sin(now / 900 + i) * 0.002;
        if (fpos[i * 3 + 1] < 0) fpos[i * 3 + 1] = 7;
      }
      fgeo.attributes.position.needsUpdate = true;
    }
    composer.render();
  }

  function go(to) {
    if (state.to === to && !state.t0) return;
    state.from = state.p; state.to = to;
    state.dur = still() ? 1 : 2100 * Math.abs(to - state.p) + 100;
    state.t0 = performance.now();
    if (opt.onToggle) opt.onToggle(to === 1);
  }

  const visibleRise = () => 90 - baseElevation(ease(state.p));
  const raycaster = new THREE.Raycaster();
  function noteAt(ev) {
    if (!active) return false;
    const r = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), camera);
    return raycaster.intersectObject(active.group)[0]?.object === active.note;
  }
  function tap(ev) {
    if (ev && opt.onNote && state.to === 1 && noteAt(ev)) opt.onNote();
    else go(state.to === 1 ? 0 : 1);
  }
  const unbind = G.scene.bindCardControls(host, renderer.domElement, pose, visibleRise, tap, opt.interactive);

  function resize() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w / 2, h / 2);
    sparkle.uHeight.value = renderer.domElement.height;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  state.raf = requestAnimationFrame(frame);

  if (window.GREETING_DEBUG) window.__g3d = { scene, state, pose, get active() { return active; } };
  return {
    setCard(card) { setCard(card); },
    open() { go(1); },
    close() { go(0); },
    toggle() { go(state.to === 1 ? 0 : 1); },
    isOpen() { return state.to === 1; },
    resetView() { pose.yaw = pose.pitch = 0; },
    jump(p) { state.p = state.from = state.to = p; state.t0 = 0; apply(); },
    refit() {},
    ready() { return state.card ? buildDesign(state.card.design) : Promise.resolve(); },
    destroy() {
      state.alive = false;
      unbind();
      cancelAnimationFrame(state.raf);
      ro.disconnect();
      cache.forEach((job) => job.then((b) => b.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); })).catch(() => {}));
      renderer.dispose();
      host.textContent = "";
    },
  };
}

G.scene3d = { create, supported: webglOK };
if (window.GREETING_DEBUG) window.__g3dlib = { paintSet, cutShapes, traceOutlines, FINISH };
