/* "Temple at sunset": a many-layered paper-cut of a Thai royal temple at dusk,
 * drawn from a photo of tiered roofs, a gold chedi, mosaic prangs and a white wall.
 * It registers itself with Greeting.designs. */
(function (G) {
  "use strict";
  const D = G.designs;
  const { W, H } = D;
  const PAPER = "#fdf6e9";
  const svg = (w, h, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
  const cut = (body, width = 3) =>
    `<g stroke="${PAPER}" stroke-width="${width}" stroke-linejoin="round" paint-order="stroke">${body}</g>`;
  const f = (n) => (+n).toFixed(1);
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // Colours: the farther a layer, the more it takes on the dusk haze.
  const GOLD = "#f0b23c", GOLD_D = "#c98a1e", RED = "#c2312b", GREEN = "#2f7d5b", BLUE = "#3f6fb5";

  /* One tier of a Thai roof seen from the front: a steep trapezoid with a green border,
   * a red field, gold barge boards with a serrated edge, and curled gold finials. */
  function tier(cx, by, w, h, c) {
    const tw = w * 0.5, x0 = cx - w / 2, x1 = cx + w / 2, t0 = cx - tw / 2, t1 = cx + tw / 2, ty = by - h;
    const inset = 4;
    let s = `<path d="M${f(x0 - 5)} ${f(by - 7)} Q ${f(x0)} ${f(by + 1)} ${f(x0 + 6)} ${f(by)} L${f(t0)} ${f(ty)} L${f(t1)} ${f(ty)} L${f(x1 - 6)} ${f(by)} Q ${f(x1)} ${f(by + 1)} ${f(x1 + 5)} ${f(by - 7)} L${f(x1 + 2)} ${f(by + 3)} L${f(x0 - 2)} ${f(by + 3)}Z" fill="${c.edge}"/>`;
    s += `<path d="M${f(x0 + inset * 2.4)} ${f(by - 1)} L${f(t0 + inset)} ${f(ty + inset)} L${f(t1 - inset)} ${f(ty + inset)} L${f(x1 - inset * 2.4)} ${f(by - 1)}Z" fill="${c.field}"/>`;
    // serrated gold barge boards
    s += `<path d="M${f(x0 + 3)} ${f(by)} L${f(t0)} ${f(ty)} M${f(x1 - 3)} ${f(by)} L${f(t1)} ${f(ty)}" stroke="${c.gold}" stroke-width="2.2" fill="none"/>`;
    s += `<path d="M${f(x0 + 5)} ${f(by - 3)} L${f(t0 + 2)} ${f(ty + 3)} M${f(x1 - 5)} ${f(by - 3)} L${f(t1 - 2)} ${f(ty + 3)}" stroke="${c.gold}" stroke-width="2.6" stroke-dasharray="1.6 3" fill="none"/>`;
    // curled finials at the ridge ends and the eaves
    s += `<path d="M${f(t0)} ${f(ty)} q -2 -9 4 -13 q -5 6 -1 13Z M${f(t1)} ${f(ty)} q 2 -9 -4 -13 q 5 6 1 13Z" fill="${c.gold}"/>`;
    s += `<path d="M${f(x0 - 5)} ${f(by - 7)} q -3 -6 1 -10 q -1 5 2 9Z M${f(x1 + 5)} ${f(by - 7)} q 3 -6 -1 -10 q 1 5 -2 9Z" fill="${c.gold}"/>`;
    return s;
  }
  /* A roof of n tiers: upper tiers sit higher and narrower, behind the lower ones. */
  function roof(cx, by, w, n, th, c) {
    let s = "";
    for (let i = n - 1; i >= 0; i--) s += tier(cx, by - i * th * 0.72, w * (1 - i * 0.2), th, c);
    return s;
  }
  /* The front gable: a gold triangle with a red inner field and carved lines. */
  function gable(cx, by, w, h, c) {
    let s = `<path d="M${f(cx - w / 2)} ${f(by)} L${f(cx)} ${f(by - h)} L${f(cx + w / 2)} ${f(by)}Z" fill="${c.gold}"/>`;
    s += `<path d="M${f(cx - w / 2 + 7)} ${f(by - 3)} L${f(cx)} ${f(by - h + 9)} L${f(cx + w / 2 - 7)} ${f(by - 3)}Z" fill="${c.field}"/>`;
    s += `<circle cx="${f(cx)}" cy="${f(by - h * 0.38)}" r="${f(h * 0.12)}" fill="${c.gold}"/>`;
    for (let k = -2; k <= 2; k++) if (k) s += `<path d="M${f(cx + k * w * 0.09)} ${f(by - 4)} L${f(cx + k * w * 0.05)} ${f(by - h * 0.55)}" stroke="${c.gold}" stroke-width="1.4"/>`;
    s += `<path d="M${f(cx)} ${f(by - h)} q -3 -12 4 -18 q -6 9 -1 18Z" fill="${c.gold}"/>`;
    return s;
  }
  /* The hall's body: pale walls, gold-capped columns and dark doorways. */
  function hall(cx, by, w, h, c, doors = 3) {
    let s = `<rect x="${f(cx - w / 2)}" y="${f(by - h)}" width="${f(w)}" height="${f(h)}" fill="${c.wall}"/>`;
    const cols = Math.max(4, Math.round(w / 16));
    for (let i = 0; i <= cols; i++) {
      const x = cx - w / 2 + (i * w) / cols - 2.5;
      s += `<rect x="${f(x)}" y="${f(by - h)}" width="5" height="${f(h)}" fill="${c.col}"/><rect x="${f(x - 1.5)}" y="${f(by - h)}" width="8" height="5" fill="${c.gold}"/>`;
    }
    for (let i = 0; i < doors; i++) {
      const x = cx - (doors - 1) * 15 + i * 30;
      s += `<path d="M${f(x - 6)} ${f(by)} V${f(by - h * 0.55)} L${f(x)} ${f(by - h * 0.72)} L${f(x + 6)} ${f(by - h * 0.55)} V${f(by)}Z" fill="${c.door}"/>`;
    }
    s += `<rect x="${f(cx - w / 2 - 4)}" y="${f(by - 4)}" width="${f(w + 8)}" height="4" fill="${c.gold}"/>`;
    return s;
  }
  /* A slender prang: a stepped base, a stack of rounded mosaic tiers and a gold tip. */
  function prang(cx, by, w, h, c) {
    let s = "";
    const baseH = h * 0.16;
    for (let i = 0; i < 3; i++) {
      const bw = w * (1 - i * 0.12), bh = baseH / 3;
      s += `<rect x="${f(cx - bw / 2)}" y="${f(by - (i + 1) * bh)}" width="${f(bw)}" height="${f(bh + 0.5)}" fill="${i % 2 ? c.light : c.body}"/>`;
    }
    const n = 9, bodyH = h * 0.62;
    let y = by - baseH;
    for (let i = 0; i < n; i++) {
      const k = i / n, tw = w * (0.86 - k * 0.62), th = bodyH / n;
      s += `<rect x="${f(cx - tw / 2)}" y="${f(y - th)}" width="${f(tw)}" height="${f(th + 0.6)}" rx="${f(th * 0.45)}" fill="${i % 2 ? c.light : c.body}"/>`;
      for (let d = -1; d <= 1; d++) s += `<circle cx="${f(cx + d * tw * 0.28)}" cy="${f(y - th / 2)}" r="1.2" fill="${c.dot}"/>`;
      y -= th * 0.98;
    }
    s += `<rect x="${f(cx - w * 0.16)}" y="${f(by - baseH - bodyH * 0.38)}" width="${f(w * 0.32)}" height="${f(bodyH * 0.16)}" rx="2" fill="${c.niche}"/>`;
    s += `<path d="M${f(cx - 1.6)} ${f(y)} L${f(cx)} ${f(by - h)} L${f(cx + 1.6)} ${f(y)}Z" fill="${GOLD}"/><circle cx="${f(cx)}" cy="${f(y - 4)}" r="2.2" fill="${GOLD}"/>`;
    return s;
  }
  /* A bell-shaped chedi: stepped plinth, bell, ringed spire, thin finial. */
  function chedi(cx, by, w, h, c) {
    let s = "";
    const steps = 3, sh = h * 0.05;
    for (let i = 0; i < steps; i++) {
      const sw = w * (1 - i * 0.1);
      s += `<rect x="${f(cx - sw / 2)}" y="${f(by - (i + 1) * sh)}" width="${f(sw)}" height="${f(sh + 0.5)}" fill="${i % 2 ? c.light : c.dark}"/>`;
    }
    const bb = by - steps * sh, bw = w * 0.78, bh = h * 0.3;
    s += `<path d="M${f(cx - bw / 2)} ${f(bb)} C ${f(cx - bw / 2)} ${f(bb - bh * 0.7)}, ${f(cx - bw * 0.28)} ${f(bb - bh)}, ${f(cx)} ${f(bb - bh)} C ${f(cx + bw * 0.28)} ${f(bb - bh)}, ${f(cx + bw / 2)} ${f(bb - bh * 0.7)}, ${f(cx + bw / 2)} ${f(bb)}Z" fill="${c.body}"/>`;
    s += `<path d="M${f(cx - bw * 0.36)} ${f(bb - bh * 0.25)} Q ${f(cx)} ${f(bb - bh * 0.4)} ${f(cx + bw * 0.36)} ${f(bb - bh * 0.25)}" stroke="${c.dark}" stroke-width="1.6" fill="none"/>`;
    s += `<rect x="${f(cx - w * 0.16)}" y="${f(bb - bh - h * 0.05)}" width="${f(w * 0.32)}" height="${f(h * 0.05)}" fill="${c.dark}"/>`;
    let y = bb - bh - h * 0.05;
    const rings = 11, rh = h * 0.34 / rings;
    for (let i = 0; i < rings; i++) {
      const rw = w * (0.24 - i * 0.017);
      s += `<ellipse cx="${f(cx)}" cy="${f(y - rh / 2)}" rx="${f(rw / 2)}" ry="${f(rh * 0.62)}" fill="${i % 2 ? c.light : c.body}"/>`;
      y -= rh;
    }
    s += `<path d="M${f(cx - 1.8)} ${f(y)} L${f(cx)} ${f(by - h)} L${f(cx + 1.8)} ${f(y)}Z" fill="${c.body}"/><circle cx="${f(cx)}" cy="${f(y - 6)}" r="2.4" fill="${c.light}"/>`;
    return s;
  }
  /* The tall green-and-gold tower: many narrowing tiers with gold bands and small finials. */
  function tower(cx, by, w, h, c) {
    let s = "";
    const n = 12;
    let y = by;
    for (let i = 0; i < n; i++) {
      const k = i / n, tw = w * (1 - k * 0.82), th = (h * 0.8) / n;
      s += `<path d="M${f(cx - tw / 2)} ${f(y)} L${f(cx - tw * 0.42)} ${f(y - th)} L${f(cx + tw * 0.42)} ${f(y - th)} L${f(cx + tw / 2)} ${f(y)}Z" fill="${i % 3 === 2 ? c.gold : c.body}"/>`;
      s += `<rect x="${f(cx - tw / 2)}" y="${f(y - 2)}" width="${f(tw)}" height="2" fill="${c.gold}"/>`;
      if (i % 3 === 0 && i < n - 2) s += `<path d="M${f(cx - tw / 2)} ${f(y)} l -3 -9 l 5 4Z M${f(cx + tw / 2)} ${f(y)} l 3 -9 l -5 4Z" fill="${c.gold}"/>`;
      if (i < 4) for (let d = -1; d <= 1; d++) s += `<rect x="${f(cx + d * tw * 0.25 - 2)}" y="${f(y - th * 0.8)}" width="4" height="${f(th * 0.55)}" rx="2" fill="${c.dark}"/>`;
      y -= th;
    }
    s += `<path d="M${f(cx - 2.2)} ${f(y)} L${f(cx)} ${f(by - h)} L${f(cx + 2.2)} ${f(y)}Z" fill="${c.gold}"/>`;
    return s;
  }
  function treeBand(w, h, seed, cols) {
    const r = rng(seed);
    let s = "";
    for (let layer = 0; layer < 3; layer++) {
      const col = cols[layer];
      for (let i = 0; i < 26; i++) {
        const x = r() * w, rad = 10 + r() * 18, y = h - 6 - r() * (h * 0.45) - layer * 6;
        s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${col}"/>`;
      }
    }
    s += `<rect x="0" y="${f(h - 14)}" width="${w}" height="14" fill="${cols[2]}"/>`;
    return s;
  }
  function wall(w, h) {
    let s = `<rect x="0" y="${f(h * 0.42)}" width="${w}" height="${f(h * 0.58)}" fill="#f3efe8"/>`;
    s += `<rect x="0" y="${f(h * 0.42)}" width="${w}" height="5" fill="#d9d2c6"/>`;
    s += `<rect x="0" y="${f(h * 0.78)}" width="${w}" height="4" fill="#b9463c"/>`;
    const n = 26, mw = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * mw + mw / 2;
      // a merlon shaped like a leaf with a pointed top
      s += `<path d="M${f(x - mw * 0.36)} ${f(h * 0.44)} V${f(h * 0.24)} Q ${f(x - mw * 0.36)} ${f(h * 0.06)} ${f(x)} 0 Q ${f(x + mw * 0.36)} ${f(h * 0.06)} ${f(x + mw * 0.36)} ${f(h * 0.24)} V${f(h * 0.44)}Z" fill="#f7f4ee"/>`;
      s += `<path d="M${f(x)} ${f(h * 0.14)} L${f(x - 3)} ${f(h * 0.3)} L${f(x)} ${f(h * 0.36)} L${f(x + 3)} ${f(h * 0.3)}Z" fill="#c9a24a"/>`;
      if (i % 3 === 1) s += `<circle cx="${f(x)}" cy="${f(h * 0.62)}" r="3" fill="#c2312b" opacity="0.8"/>`;
    }
    return s;
  }
  function cloudBand(y, amp, n, color, seed, w = W) {
    const r = rng(seed);
    let d = `M0 ${f(y + amp)}`;
    const step = w / n;
    for (let i = 0; i < n; i++) {
      r(); // skips one random number; without this the clouds change shape
      const x0 = i * step, hh = amp * (0.5 + r() * 0.9);
      d += ` Q ${f(x0 + step * 0.1)} ${f(y - hh)} ${f(x0 + step / 2)} ${f(y - hh * 0.9)} Q ${f(x0 + step * 0.9)} ${f(y - hh)} ${f(x0 + step)} ${f(y + amp * 0.2)}`;
    }
    d += ` L${w} ${f(y + amp * 3)} L0 ${f(y + amp * 3)}Z`;
    return `<path d="${d}" fill="${color}"/>`;
  }

  function temple() {
    const sky = "tsk" + Math.random().toString(36).slice(2, 7);
    const sun = sky + "s";
    // ---- back wall: dusk sky made of overlapping paper clouds ----
    const backdrop = svg(W, H,
      `<defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1640"/><stop offset="0.35" stop-color="#6a2848"/><stop offset="0.62" stop-color="#d9563a"/><stop offset="0.85" stop-color="#f6a04a"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>` +
      `<radialGradient id="${sun}"><stop offset="0" stop-color="#fff2c4"/><stop offset="0.35" stop-color="#ffd36e" stop-opacity="0.9"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="${W}" height="${H}" fill="url(#${sky})"/>` +
      `<circle cx="150" cy="268" r="120" fill="url(#${sun})"/>` +
      cut(cloudBand(40, 14, 6, "#4a1f4c", 3) + cloudBand(92, 16, 5, "#8a2f4a", 5) + cloudBand(150, 18, 6, "#c4433a", 8) +
        cloudBand(200, 14, 7, "#e8743e", 11) + cloudBand(244, 12, 5, "#f59a46", 13), 2) +
      `<circle cx="150" cy="276" r="26" fill="#ffe8a6"/>` +
      cut(cloudBand(286, 10, 6, "#ffc062", 17), 2) +
      `<g fill="#3a1a34" opacity="0.75"><path d="M392 214 q6 -5 11 0 q5 -5 11 0 q-5 -2 -11 2 q-6 -4 -11 -2Z"/><path d="M420 196 q4 -4 8 0 q4 -4 8 0 q-4 -1 -8 2 q-4 -3 -8 -2Z"/><path d="M366 232 q4 -3 7 0 q3 -3 7 0 q-3 -1 -7 1 q-4 -2 -7 -1Z"/></g>` +
      `<path d="M0 ${H - 46} L${W} ${H - 52} L${W} ${H} L0 ${H}Z" fill="#7a3a55"/>`);

    // ---- floor: the courtyard, warm stone in evening light ----
    let tiles = "";
    for (let y = 0; y < H; y += 34) for (let x = (y / 34) % 2 ? -30 : 0; x < W; x += 60)
      tiles += `<rect x="${x + 1}" y="${y + 1}" width="58" height="32" fill="#e9c9a4" opacity="${(0.5 + ((x * 7 + y * 3) % 5) / 10).toFixed(2)}"/>`;
    const floor = svg(W, H, `<rect width="${W}" height="${H}" fill="#d8ae86"/>${tiles}<rect width="${W}" height="${H}" fill="#ff9a4a" opacity="0.12"/>`);

    // ---- pop-up layers, back to front ----
    const hazeC = { edge: "#6f3550", field: "#8e3f52", gold: "#c97a4a", wall: "#9a5a63", col: "#8a4a58", door: "#5e2b44" };
    let far = "";
    far += roof(70, 150, 150, 3, 30, hazeC) + roof(430, 156, 170, 3, 30, hazeC);
    far += tower(260, 176, 56, 176, { body: "#7c3e58", gold: "#b86d4c", dark: "#5e2b44" });
    far += chedi(352, 176, 52, 150, { body: "#a8604e", light: "#c27a55", dark: "#80444e" });
    far += `<rect x="0" y="150" width="520" height="26" fill="#6a3150"/>`;
    for (let i = 0; i < 14; i++) far += `<rect x="${8 + i * 37}" y="156" width="10" height="14" fill="#4c2140"/>`;
    const farLayer = svg(520, 176, cut(far, 2));

    const goldC = { body: GOLD, light: "#ffd36e", dark: GOLD_D };
    const chediLayer = svg(110, 220, cut(chedi(55, 220, 104, 218, goldC), 2.5));
    const towerLayer = svg(110, 225, cut(
      `<rect x="10" y="196" width="90" height="29" fill="#e0b14a"/><rect x="10" y="196" width="90" height="4" fill="#fff0b8"/>` +
      tower(55, 198, 84, 196, { body: GREEN, gold: GOLD, dark: "#1c4f39" }), 2.5));

    const roofC = { edge: GREEN, field: RED, gold: GOLD, wall: "#f4ead6", col: "#e9d9b8", door: "#5a2a22" };
    const mainHall = svg(250, 170, cut(
      hall(125, 170, 196, 58, roofC, 3) + roof(125, 116, 250, 3, 34, roofC) + gable(125, 112, 70, 44, roofC) +
      `<path d="M125 50 L125 6" stroke="${GOLD}" stroke-width="3"/><path d="M119 52 h12 l-6 -12Z" fill="${GOLD}"/>`, 2.5));
    const sideHall = svg(200, 150, cut(
      hall(100, 150, 150, 50, roofC, 2) + roof(100, 104, 200, 3, 30, roofC) + gable(100, 100, 58, 38, roofC), 2.5));
    const goldSmall = svg(70, 150, cut(chedi(35, 150, 64, 148, goldC), 2));
    const mosaicC = { body: "#eef2f8", light: "#c9d8ee", dot: BLUE, niche: "#2e4e86" };
    const prangA = svg(56, 170, cut(prang(28, 170, 52, 168, mosaicC), 2));
    const prangB = svg(60, 190, cut(prang(30, 190, 56, 188, mosaicC), 2));
    const prangC = svg(56, 172, cut(prang(28, 172, 52, 170, mosaicC), 2));
    const trees = svg(520, 80, cut(treeBand(520, 80, 41, ["#2d5a3a", "#3f7a45", "#5d9a4e"]), 2));
    const wallLayer = svg(520, 62, cut(wall(520, 62), 2));

    // cover: deep red with gold border, a row of small spires
    const coverMotif = cut(`<g transform="translate(-30 -62) scale(0.55)">` + chedi(55, 220, 104, 218, goldC) + `</g>`, 2);
    let pattern = "";
    const r = rng(77);
    for (let i = 0; i < 40; i++) {
      const x = r() * W, y = r() * H;
      pattern += `<path d="M${f(x)} ${f(y - 5)} q 3 4 0 10 q -3 -6 0 -10Z" fill="#f0b23c" opacity="0.28"/>`;
    }
    const cover = svg(W, H,
      `<rect width="${W}" height="${H}" fill="#8f1f24"/>` + pattern +
      `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="10" fill="none" stroke="${GOLD}" stroke-width="2.5"/>` +
      `<rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="7" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0.7"/>` +
      `<g transform="translate(${W / 2} 92)">${coverMotif}</g>`);

    return {
      id: "temple",
      palette: { ink: "#3a1a1c", accent: RED, glow: GOLD },
      backdrop, floor, cover,
      coverInk: "#ffe3a3",
      layers: [
        { x: 260, d: 34, w: 520, h: 176, svg: farLayer },
        { x: 408, d: 84, w: 110, h: 220, svg: chediLayer },
        { x: 250, d: 90, w: 110, h: 225, svg: towerLayer },
        { x: 130, d: 130, w: 250, h: 170, svg: mainHall },
        { x: 380, d: 160, w: 200, h: 150, svg: sideHall },
        { x: 200, d: 196, w: 70, h: 150, svg: goldSmall },
        { x: 90, d: 214, w: 56, h: 170, svg: prangA },
        { x: 300, d: 226, w: 60, h: 190, svg: prangB },
        { x: 470, d: 238, w: 56, h: 172, svg: prangC },
        { x: 260, d: 290, w: 520, h: 80, svg: trees },
        { x: 260, d: 346, w: 520, h: 62, svg: wallLayer },
      ],
    };
  }

  D.add("temple", temple);
})(window.Greeting = window.Greeting || {});
