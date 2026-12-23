/* The three card designs, drawn as paper-cut SVG.
 *
 * A card has two panels of W x H: the floor (base) and the back wall. Each design gives
 *  - backdrop: the art on the inside of the back wall
 *  - floor: the art on the inside of the base
 *  - cover: the art on the outside (what you see when the card is closed)
 *  - layers: pop-up pieces standing on the floor; d = distance of a piece's fold line
 *    from the spine, x = its centre, w/h = its size, all in card pixels.
 */
(function (G) {
  "use strict";
  const W = 520, H = 380;
  const PAPER = "#fdf8ee";

  // Small seeded random generator so the art is the same on every screen.
  function rng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  let uidN = 0;
  const uid = (p) => p + "-" + (++uidN);

  const svg = (w, h, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
  // Paper edge: a light outline drawn under the fill, like a die-cut piece.
  const cut = (body, width = 3) =>
    `<g stroke="${PAPER}" stroke-width="${width}" stroke-linejoin="round" paint-order="stroke">${body}</g>`;

  function stars(r, n, w, h, color = "#fff8e0") {
    let out = "";
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, s = 0.6 + r() * 1.6;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(2)}" fill="${color}" opacity="${(0.45 + r() * 0.55).toFixed(2)}"/>`;
    }
    return out;
  }
  function flakes(r, n, w, h) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, s = 1 + r() * 2.2;
      out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}" fill="#ffffff" opacity="${(0.35 + r() * 0.5).toFixed(2)}"/>`;
    }
    return out;
  }
  // A pine: three stacked triangles and a trunk, standing on (x, base).
  function pine(x, base, h, color, trunk = "#4a3020") {
    const w = h * 0.62;
    let p = `<rect x="${(x - w * 0.06).toFixed(1)}" y="${(base - h * 0.14).toFixed(1)}" width="${(w * 0.12).toFixed(1)}" height="${(h * 0.14).toFixed(1)}" fill="${trunk}"/>`;
    const tiers = [[0.0, 0.48, 1.0], [0.22, 0.72, 0.78], [0.46, 1.0, 0.55]];
    for (const [top, bot, ww] of tiers) {
      const yb = base - h * 0.12 - (1 - bot) * h * 0.85 + 0;
      const yt = base - h * (0.12 + 0.88 * (1 - top * 0)) + top * h * 0.0;
      void yt;
    }
    // simple, readable shape
    const b = base - h * 0.12;
    p += `<path d="M${x} ${base - h} L${x + w * 0.28} ${b - h * 0.58} L${x + w * 0.18} ${b - h * 0.58} L${x + w * 0.4} ${b - h * 0.3} L${x + w * 0.28} ${b - h * 0.3} L${x + w * 0.5} ${b} L${x - w * 0.5} ${b} L${x - w * 0.28} ${b - h * 0.3} L${x - w * 0.4} ${b - h * 0.3} L${x - w * 0.18} ${b - h * 0.58} L${x - w * 0.28} ${b - h * 0.58} Z" fill="${color}"/>`;
    // scored fold: the right half sits a little darker
    p += `<path d="M${x} ${base - h} L${x + w * 0.28} ${b - h * 0.58} L${x + w * 0.18} ${b - h * 0.58} L${x + w * 0.4} ${b - h * 0.3} L${x + w * 0.28} ${b - h * 0.3} L${x + w * 0.5} ${b} L${x} ${b} Z" fill="#000" opacity="0.16"/>`;
    // snow resting on each tier
    const t = Math.max(2, h * 0.035);
    for (const [y, hw] of [[b - h * 0.58, w * 0.28], [b - h * 0.3, w * 0.4], [b, w * 0.5]]) {
      p += `<path d="M${(x - hw).toFixed(1)} ${y.toFixed(1)} Q${(x - hw * 0.5).toFixed(1)} ${(y - t * 1.6).toFixed(1)} ${x} ${(y - t * 0.6).toFixed(1)} Q${(x + hw * 0.5).toFixed(1)} ${(y - t * 1.6).toFixed(1)} ${(x + hw).toFixed(1)} ${y.toFixed(1)} Q${(x + hw * 0.4).toFixed(1)} ${(y + t).toFixed(1)} ${x} ${(y + t * 0.3).toFixed(1)} Q${(x - hw * 0.4).toFixed(1)} ${(y + t).toFixed(1)} ${(x - hw).toFixed(1)} ${y.toFixed(1)}Z" fill="#f4f8fb"/>`;
    }
    return p;
  }
  function gift(x, y, w, h, box, ribbon) {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${box}"/>` +
      `<rect x="${x + w / 2 - 2.5}" y="${y}" width="5" height="${h}" fill="${ribbon}"/>` +
      `<rect x="${x}" y="${y + h / 2 - 2.5}" width="${w}" height="5" fill="${ribbon}"/>` +
      `<path d="M${x + w / 2} ${y} q-9 -10 -12 -2 q3 6 12 2 q9 -10 12 -2 q-3 6 -12 2Z" fill="${ribbon}"/>`;
  }
  function burst(cx, cy, r, color, n = 14) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x1 = cx + Math.cos(a) * r * 0.25, y1 = cy + Math.sin(a) * r * 0.25;
      const x2 = cx + Math.cos(a) * r, y2 = cy + Math.sin(a) * r;
      out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>` +
        `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="2" fill="${color}"/>`;
    }
    return `<g opacity="0.85">${out}</g>`;
  }
  function coverPattern(r, color) {
    let out = "";
    for (let i = 0; i < 28; i++) {
      const x = r() * W, y = r() * H, s = 4 + r() * 5;
      out += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})" stroke="${color}" stroke-width="1.4" stroke-linecap="round" opacity="0.5">` +
        `<line x1="${-s}" y1="0" x2="${s}" y2="0"/><line x1="${-s / 2}" y1="${-s * 0.87}" x2="${s / 2}" y2="${s * 0.87}"/><line x1="${-s / 2}" y1="${s * 0.87}" x2="${s / 2}" y2="${-s * 0.87}"/></g>`;
    }
    return out;
  }
  function coverFrame(bg, gold, motif, seed) {
    const r = rng(seed);
    return svg(W, H,
      `<rect width="${W}" height="${H}" fill="${bg}"/>` + coverPattern(r, gold) +
      `<rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="10" fill="none" stroke="${gold}" stroke-width="2.5"/>` +
      `<rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="7" fill="none" stroke="${gold}" stroke-width="1" opacity="0.7"/>` +
      `<g transform="translate(${W / 2} 92)">${motif}</g>`);
  }

  // ---------------- Snowy forest ----------------
  function forest() {
    const sky = uid("fsky"), glow = uid("fglow"), r = rng(7);
    const backdrop = svg(W, H,
      `<defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#081427"/><stop offset="0.6" stop-color="#173456"/><stop offset="1" stop-color="#3a6788"/></linearGradient>` +
      `<radialGradient id="${glow}"><stop offset="0" stop-color="#ffe9a8" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="${W}" height="${H}" fill="url(#${sky})"/>` + stars(r, 90, W, 260) +
      `<path d="M-10 150 C 120 90, 220 170, 330 110 S 480 120, 540 80 L540 130 C 470 170, 380 150, 300 175 S 90 160, -10 200 Z" fill="#6fe3b0" opacity="0.13"/>` +
      `<circle cx="478" cy="44" r="46" fill="url(#${glow})"/><circle cx="478" cy="44" r="22" fill="#fbe7a1"/><circle cx="487" cy="38" r="19" fill="#0e1e38"/>` +
      (() => { const tr = rng(19); let s = ""; for (let i = 0; i < 22; i++) s += pine(8 + i * 24 + tr() * 8, H - 44, 34 + tr() * 30, "#24476a", "#24476a"); return `<g opacity="0.75">${s}</g>`; })() +
      `<path d="M0 ${H - 40} Q 130 ${H - 70} 260 ${H - 46} T ${W} ${H - 52} L ${W} ${H} L 0 ${H} Z" fill="#dfe8ef"/>`);
    const floor = svg(W, H,
      `<rect width="${W}" height="${H}" fill="#e9eff4"/>` +
      `<path d="M0 40 Q 140 10 260 36 T 520 30 L520 0 L0 0Z" fill="#d6e1ea"/>` + flakes(rng(3), 40, W, H).replace(/#ffffff/g, "#c9d6e2"));

    const mountains = svg(520, 190, cut(
      `<path d="M0 190 L0 120 L70 60 L120 100 L190 30 L260 105 L320 55 L390 112 L450 48 L520 98 L520 190Z" fill="#2c4d73"/>` +
      `<path d="M70 60 L120 100 L70 190Z M190 30 L260 105 L190 190Z M320 55 L390 112 L320 190Z M450 48 L520 98 L520 190 L450 190Z" fill="#000" opacity="0.18"/>` +
      `<path d="M190 30 L214 56 L200 52 L190 62 L178 50 L168 54Z M450 48 L470 66 L458 64 L448 72 L438 62 L430 66Z M70 60 L88 75 L76 74 L68 80 L60 72Z" fill="#eef4f8"/>` +
      `<path d="M0 190 L0 150 L60 122 L130 150 L210 108 L290 150 L370 120 L450 150 L520 128 L520 190Z" fill="#3b6390"/>` +
      `<path d="M210 108 L226 117 L210 116 L198 122Z M370 120 L384 128 L370 127 L360 131Z" fill="#eef4f8"/>`));
    let row = "";
    const rr = rng(11);
    for (let i = 0; i < 12; i++) {
      const x = 20 + i * 42 + rr() * 10, h = 95 + rr() * 80;
      row += pine(x, 180, h, i % 2 ? "#1d4a3c" : "#235743");
    }
    const pineRow = svg(500, 180, cut(row));
    const bigPine = svg(120, 170, cut(
      pine(60, 170, 165, "#2e6a4f") +
      `<circle cx="48" cy="96" r="5" fill="#c8323a"/><circle cx="74" cy="118" r="5" fill="#e9b94a"/><circle cx="44" cy="138" r="5" fill="#e9b94a"/><circle cx="66" cy="76" r="4.5" fill="#c8323a"/><circle cx="80" cy="146" r="5" fill="#c8323a"/>` +
      `<path d="M60 0 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1Z" fill="#f2c94c"/>`, 2.5));
    const cabin = svg(210, 145, cut(
      `<rect x="150" y="10" width="18" height="40" fill="#5b3324"/>` +
      `<path d="M148 12 q11 -7 22 0 v3 h-22z" fill="#f4f6f8"/>` +
      `<circle cx="172" cy="-6" r="4.5" fill="#d9e0e6" opacity="0.6"/><circle cx="179" cy="-16" r="3.5" fill="#d9e0e6" opacity="0.45"/>` +
      `<circle cx="164" cy="4" r="6" fill="#d9e0e6" opacity="0.8"/>` +
      `<rect x="28" y="62" width="154" height="83" fill="#7b4029"/>` +
      `<path d="M28 76 H182 M28 90 H182 M28 104 H182 M28 118 H182 M28 132 H182" stroke="#5f2f1d" stroke-width="1.6" opacity="0.7"/>` +
      `<path d="M10 66 L105 12 L200 66 Z" fill="#9a2f2c"/>` +
      `<path d="M10 66 L105 12 L200 66 L194 70 Q 170 62 150 72 Q 130 62 105 70 Q 80 60 60 72 Q 40 62 16 70Z" fill="#f4f6f8"/>` +
      `<path d="M34 69 l3 9 3 -9Z M62 71 l2.5 7 2.5 -7Z M92 69 l3 10 3 -10Z M170 69 l3 9 3 -9Z M186 70 l2.5 7 2.5 -7Z" fill="#eaf2f8"/>` +
      `<rect x="48" y="86" width="34" height="28" fill="#ffd36b"/><path d="M65 86 V114 M48 100 H82" stroke="#7b4029" stroke-width="3"/>` +
      `<rect x="120" y="92" width="34" height="53" rx="3" fill="#4a2618"/><circle cx="146" cy="120" r="2.5" fill="#f2c94c"/>` +
      `<path d="M116 92 q21 -16 42 0" fill="none" stroke="#2f6b4f" stroke-width="6"/><circle cx="137" cy="85" r="3" fill="#c8323a"/>`));
    const drift = svg(520, 70, cut(
      `<path d="M0 70 L0 34 Q 60 10 130 30 Q 200 50 270 26 Q 350 4 420 28 Q 480 46 520 24 L520 70Z" fill="#f2f6fa"/>` +
      gift(70, 22, 34, 28, "#c8323a", "#f2c94c") + gift(110, 32, 24, 20, "#2e6a4f", "#fdf8ee") +
      gift(380, 18, 30, 30, "#e9b94a", "#c8323a") +
      `<path d="M300 40 h60 q8 0 8 -8 M300 40 q-6 0 -8 -6" fill="none" stroke="#8a4b2a" stroke-width="4" stroke-linecap="round"/><rect x="304" y="24" width="50" height="12" rx="3" fill="#c8323a"/>`, 2.5));

    return {
      id: "forest",
      palette: { ink: "#1d2b3a", accent: "#2e6a4f", glow: "#ffd36b" },
      backdrop, floor,
      cover: coverFrame("#163a30", "#e9c46a", cut(pine(0, 60, 80, "#2e6a4f") + `<path d="M0 -24 l4 9 10 1 -8 6 3 10 -9 -6 -9 6 3 -10 -8 -6 10 -1Z" fill="#f2c94c"/>`, 2), 21),
      coverInk: "#f6e7bd",
      layers: [
        { x: 260, d: 70, w: 520, h: 190, svg: mountains },
        { x: 260, d: 140, w: 500, h: 180, svg: pineRow },
        { x: 110, d: 215, w: 120, h: 170, svg: bigPine },
        { x: 350, d: 235, w: 210, h: 145, svg: cabin },
        { x: 260, d: 315, w: 520, h: 70, svg: drift },
      ],
    };
  }

  // ---------------- Gingerbread lane ----------------
  function gingerbread() {
    const sky = uid("gsky"), r = rng(5);
    const backdrop = svg(W, H,
      `<defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#25122f"/><stop offset="0.55" stop-color="#6c2c4a"/><stop offset="1" stop-color="#d9826a"/></linearGradient></defs>` +
      `<rect width="${W}" height="${H}" fill="url(#${sky})"/>` + stars(r, 50, W, 160) + flakes(r, 60, W, H) +
      `<path d="M38 48 l7 15 17 2 -13 11 4 17 -15 -9 -15 9 4 -17 -13 -11 17 -2Z" fill="#ffd166"/>` +
      `<path d="M0 ${H - 36} Q 140 ${H - 60} 280 ${H - 40} T ${W} ${H - 44} L ${W} ${H} L0 ${H}Z" fill="#f6ece4"/>`);
    const floor = svg(W, H,
      `<rect width="${W}" height="${H}" fill="#f6ece4"/>` +
      `<path d="M0 34 Q 150 6 270 30 T 520 24 L520 0 L0 0Z" fill="#ead8cc"/>` +
      Array.from({ length: 26 }, (_, i) => { const rr = rng(40 + i); return `<circle cx="${(rr() * W).toFixed(0)}" cy="${(60 + rr() * 300).toFixed(0)}" r="${(2 + rr() * 2.5).toFixed(1)}" fill="${["#e05a6b", "#5fbf9f", "#f2c14e", "#8fb3f0"][i % 4]}" opacity="0.55"/>`; }).join(""));

    let houses = "";
    const hr = rng(13);
    for (let i = 0; i < 7; i++) {
      const x = i * 76 - 6, w = 62 + hr() * 12, h = 70 + hr() * 60, base = 160;
      houses += `<path d="M${x} ${base} V${base - h} L${x + w / 2} ${base - h - 34} L${x + w} ${base - h} V${base}Z" fill="#5a2747"/>`;
      houses += `<path d="M${x - 3} ${base - h + 3} L${x + w / 2} ${base - h - 34} L${x + w + 3} ${base - h + 3}" fill="none" stroke="#fff6ee" stroke-width="5" stroke-linejoin="round"/>` +
        `<rect x="${(x + w / 2 - 6).toFixed(1)}" y="${base - 20}" width="12" height="20" rx="6" fill="#3d1a31"/>`;
      for (let k = 0; k < 2; k++) houses += `<rect x="${x + 12 + k * 26}" y="${base - h + 18}" width="12" height="14" fill="#f3c26b" opacity="0.9"/>`;
    }
    const farHouses = svg(520, 160, cut(houses, 2));
    let icing = "";
    for (let i = 0; i <= 14; i++) icing += `<circle cx="${(18 + i * 7.7).toFixed(1)}" cy="${(96 - i * 6.1).toFixed(1)}" r="5" fill="#ffffff"/><circle cx="${(232 - i * 7.7).toFixed(1)}" cy="${(96 - i * 6.1).toFixed(1)}" r="5" fill="#ffffff"/>`;
    let drips = "M14 100 H236 V103";
    for (let i = 0; i < 10; i++) { const dx = 236 - i * 22.2; drips += ` Q${(dx - 4).toFixed(1)} 115 ${(dx - 11).toFixed(1)} 107 Q${(dx - 17).toFixed(1)} 101 ${(dx - 22.2).toFixed(1)} 103`; }
    drips += "Z";
    const house = svg(250, 200, cut(
      `<rect x="40" y="88" width="170" height="112" fill="#b8733d"/>` +
      `<path d="M14 100 L125 8 L236 100Z" fill="#8c4a26"/>` + `<path d="${drips}" fill="#ffffff"/>` + icing +
      `<circle cx="90" cy="64" r="7" fill="#e05a6b"/><circle cx="125" cy="44" r="7" fill="#5fbf9f"/><circle cx="160" cy="64" r="7" fill="#f2c14e"/><circle cx="125" cy="80" r="7" fill="#8fb3f0"/>` +
      `<path d="M104 200 V160 a21 21 0 0 1 42 0 V200Z" fill="#6e3a1d"/><path d="M104 200 V160 a21 21 0 0 1 42 0 V200" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="5 4"/>` +
      `<circle cx="74" cy="132" r="15" fill="#ffd98a"/><path d="M74 117 V147 M59 132 H89" stroke="#ffffff" stroke-width="3"/>` +
      `<circle cx="176" cy="132" r="15" fill="#ffd98a"/><path d="M176 117 V147 M161 132 H191" stroke="#ffffff" stroke-width="3"/>` +
      `<path d="M40 192 Q 55 184 70 192 T 100 192 M150 192 Q 165 184 180 192 T 210 192" fill="none" stroke="#ffffff" stroke-width="4"/>` +
      `<rect x="22" y="150" width="8" height="50" fill="#ffffff"/><path d="M22 150 a10 10 0 0 1 20 0 v6 h-8 v-6 a2 2 0 0 0 -4 0" fill="#ffffff"/>` +
      `<path d="M22 160 l8 -6 M22 172 l8 -6 M22 184 l8 -6 M22 196 l8 -6" stroke="#e05a6b" stroke-width="3"/>`));
    const man = svg(90, 120, cut(
      `<path d="M45 4 a18 18 0 0 1 12 31 h22 a9 9 0 0 1 0 18 h-18 l14 44 a10 10 0 0 1 -18 6 l-12 -26 l-12 26 a10 10 0 0 1 -18 -6 l14 -44 h-18 a9 9 0 0 1 0 -18 h22 a18 18 0 0 1 12 -31Z" fill="#c47a3f"/>` +
      `<circle cx="39" cy="18" r="2.6" fill="#3a1d10"/><circle cx="51" cy="18" r="2.6" fill="#3a1d10"/><path d="M38 25 q7 6 14 0" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>` +
      `<circle cx="45" cy="48" r="3.4" fill="#e05a6b"/><circle cx="45" cy="60" r="3.4" fill="#5fbf9f"/><circle cx="45" cy="72" r="3.4" fill="#e05a6b"/>` +
      `<path d="M14 40 q4 4 0 8 M76 40 q-4 4 0 8 M30 104 q5 -3 8 2 M52 104 q5 -3 8 2" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>`, 2.5));
    const lolly = svg(70, 150, cut(
      `<rect x="32" y="60" width="6" height="90" fill="#ffffff"/>` +
      `<circle cx="35" cy="34" r="32" fill="#e05a6b"/>` +
      `<path d="M35 34 m0 -26 a26 26 0 0 1 0 52 a20 20 0 0 1 0 -40 a14 14 0 0 1 0 28 a8 8 0 0 1 0 -16" fill="none" stroke="#ffffff" stroke-width="5"/>`, 2.5));
    let fence = `<rect x="0" y="26" width="520" height="7" fill="#ffffff"/>`;
    for (let i = 0; i < 13; i++) {
      const x = 12 + i * 41;
      fence += `<path d="M${x} 55 V16 a9 9 0 0 1 18 0 v4" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>` +
        `<path d="M${x} 55 V16 a9 9 0 0 1 18 0 v4" fill="none" stroke="#e05a6b" stroke-width="8" stroke-dasharray="5 6" stroke-linecap="butt"/>`;
    }
    const fenceSvg = svg(520, 55, cut(fence, 2));

    return {
      id: "gingerbread",
      palette: { ink: "#3a1d24", accent: "#b8733d", glow: "#ffd98a" },
      backdrop, floor,
      cover: coverFrame("#7d2f25", "#f6d38a", cut(`<g transform="translate(-45 -40) scale(0.85)">` + man.replace(/<svg[^>]*>|<\/svg>/g, "") + `</g>`, 2), 33),
      coverInk: "#fbe6c2",
      layers: [
        { x: 260, d: 80, w: 520, h: 160, svg: farHouses },
        { x: 260, d: 175, w: 250, h: 200, svg: house },
        { x: 110, d: 255, w: 90, h: 120, svg: man },
        { x: 425, d: 265, w: 70, h: 150, svg: lolly },
        { x: 260, d: 330, w: 520, h: 55, svg: fenceSvg },
      ],
    };
  }

  // ---------------- Tuk-tuk Christmas ----------------
  function tuktuk() {
    const sky = uid("tsky"), r = rng(9);
    const backdrop = svg(W, H,
      `<defs><linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f0c2e"/><stop offset="0.6" stop-color="#36205e"/><stop offset="1" stop-color="#a7426f"/></linearGradient></defs>` +
      `<rect width="${W}" height="${H}" fill="url(#${sky})"/>` + stars(r, 70, W, 200) +
      burst(40, 64, 34, "#ffd166") + burst(486, 96, 30, "#ff7eb6", 12) + burst(470, 26, 18, "#7ee0d2", 10) +
      flakes(r, 30, W, H) +
      (() => { const q = rng(29); let s = "", x = 0; while (x < W) { const w = 20 + q() * 30, h = 30 + q() * 70; s += `<rect x="${x.toFixed(0)}" y="${(H - 38 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#4a2f78" opacity="0.55"/>`; x += w + 2; } return s; })() +
      `<rect x="0" y="${H - 38}" width="${W}" height="38" fill="#2a2350"/>`);
    const floor = svg(W, H,
      `<rect width="${W}" height="${H}" fill="#2d2753"/>` +
      `<path d="M0 190 H520" stroke="#f2c14e" stroke-width="5" stroke-dasharray="26 22" opacity="0.7"/>` +
      `<rect width="${W}" height="${H}" fill="#e8e6f3" opacity="0.18"/>` + flakes(rng(17), 70, W, H));

    let city = "";
    const cr = rng(23);
    let x = 130;
    while (x < 520) {
      const w = 34 + cr() * 34, h = 80 + cr() * 120;
      city += `<rect x="${x.toFixed(0)}" y="${(210 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#251f52"/>`;
      for (let yy = 210 - h + 10; yy < 200; yy += 14)
        for (let xx = x + 6; xx < x + w - 8; xx += 11)
          if (cr() > 0.45) city += `<rect x="${xx.toFixed(0)}" y="${yy.toFixed(0)}" width="5" height="7" fill="#f6d26b" opacity="${(0.5 + cr() * 0.5).toFixed(2)}"/>`;
      x += w + 4;
    }
    // A stepped temple spire on the left, drawn as plain shapes.
    const spire = `<path d="M10 210 L18 150 H90 L98 210Z M26 150 L32 110 H76 L82 150Z M38 110 L43 78 H65 L70 110Z M47 78 L54 8 L61 78Z" fill="#2f2763"/>` +
      `<path d="M30 130 H78 M40 94 H68" stroke="#f2c14e" stroke-width="2" opacity="0.7"/>`;
    const skyline = svg(520, 210, cut(spire + city, 2));

    let tree = "";
    const tiers = [[95, 40, 75, 150], [95, 80, 66, 120], [95, 120, 56, 90]];
    void tiers;
    tree += `<rect x="86" y="200" width="18" height="30" fill="#6b4226"/>` +
      `<path d="M95 18 L135 92 H118 L160 156 H138 L182 206 H8 L52 156 H30 L72 92 H55Z" fill="#1f7a5c"/>` +
      `<path d="M95 18 L135 92 H118 L160 156 H138 L182 206 H95Z" fill="#000" opacity="0.14"/>` +
      `<path d="M66 100 Q 95 116 128 98 M44 162 Q 95 184 150 160" fill="none" stroke="#f2c14e" stroke-width="3"/>`;
    const tr = rng(31), cols = ["#ff5c8a", "#ffd166", "#7ee0d2", "#ffffff", "#ff8c42"];
    const pts = [[95, 60], [80, 84], [110, 80], [70, 128], [96, 132], [122, 124], [56, 176], [84, 186], [112, 180], [140, 172], [44, 198], [148, 198]];
    for (const [px, py] of pts) tree += `<circle cx="${px}" cy="${py}" r="${(4 + tr() * 2).toFixed(1)}" fill="${cols[Math.floor(tr() * cols.length)]}"/>`;
    tree += `<path d="M95 0 l6 12 13 2 -10 9 3 13 -12 -7 -12 7 3 -13 -10 -9 13 -2Z" fill="#ffd166"/>`;
    const treeSvg = svg(190, 230, cut(tree));

    const tuk = svg(220, 130, cut(
      // gifts in the back
      gift(126, 18, 34, 30, "#ff5c8a", "#ffd166") + gift(162, 26, 30, 22, "#7ee0d2", "#ff5c8a") + gift(140, 48, 44, 18, "#ffd166", "#1f7a5c") +
      // canopy
      `<path d="M14 40 Q 16 22 40 20 H200 Q 212 22 212 36 V44 H14Z" fill="#f2c14e"/>` +
      `<path d="M14 44 H212 M40 44 V96 M120 44 V96" stroke="#3b2f63" stroke-width="5"/>` +
      // body
      `<path d="M10 96 V62 Q 12 50 26 50 H40 V96Z" fill="#17a398"/>` +
      `<path d="M40 70 H210 Q 216 70 216 78 V104 H40Z" fill="#17a398"/>` +
      `<path d="M8 96 H216 V110 H8Z" fill="#127a71"/>` +
      `<circle cx="14" cy="80" r="6" fill="#fff4c2"/>` +
      `<path d="M60 70 H110 V100 H60Z" fill="#1fbfb1"/>` +
      // wheels
      `<circle cx="36" cy="112" r="16" fill="#1a1530"/><circle cx="36" cy="112" r="6" fill="#c9c6dd"/>` +
      `<circle cx="180" cy="112" r="16" fill="#1a1530"/><circle cx="180" cy="112" r="6" fill="#c9c6dd"/>` +
      // a Santa hat on the canopy
      `<path d="M60 22 Q 76 -2 98 6 Q 88 10 92 22Z" fill="#e63946"/><rect x="56" y="18" width="40" height="7" rx="3.5" fill="#ffffff"/><circle cx="99" cy="6" r="5" fill="#ffffff"/>`));
    const elephant = svg(120, 100, cut(
      `<path d="M22 96 V70 Q 10 40 40 30 Q 70 20 92 36 Q 106 44 106 62 Q 108 76 100 84 Q 98 92 104 94 Q 108 96 104 99 Q 92 100 90 90 V96 H76 V82 H44 V96Z" fill="#9aa0c8"/>` +
      `<path d="M44 40 Q60 34 74 40 L72 66 Q58 72 46 66Z" fill="#e63946"/><path d="M46 66 Q58 72 72 66" fill="none" stroke="#ffd166" stroke-width="3"/>` +
      `<path d="M92 40 Q 74 34 70 52 Q 68 68 84 70 Q 96 66 92 40Z" fill="#b7bcde"/>` +
      `<circle cx="98" cy="50" r="2.6" fill="#1a1530"/>` +
      `<path d="M74 36 Q 86 6 110 16 Q 98 20 102 32Z" fill="#e63946"/><rect x="72" y="30" width="34" height="7" rx="3.5" fill="#ffffff" transform="rotate(-14 89 33)"/><circle cx="111" cy="15" r="5" fill="#ffffff"/>` +
      `<path d="M22 72 q-8 2 -10 -6" fill="none" stroke="#9aa0c8" stroke-width="4" stroke-linecap="round"/>`, 2.5));
    let lights = `<path d="M0 10 Q 65 34 130 12 T 260 12 T 390 12 T 520 12" fill="none" stroke="#1a1530" stroke-width="2"/>`;
    for (let i = 0; i < 20; i++) {
      const lx = 10 + i * 26, ly = 13 + Math.abs(Math.sin((lx / 130) * Math.PI)) * 9;
      lights += `<ellipse cx="${lx}" cy="${(ly + 6).toFixed(1)}" rx="4" ry="6" fill="${cols[i % cols.length]}"/>`;
    }
    lights += gift(30, 22, 26, 18, "#ff5c8a", "#ffffff") + gift(470, 20, 30, 20, "#7ee0d2", "#ffd166");
    const lightsSvg = svg(520, 42, cut(lights, 2));

    return {
      id: "tuktuk",
      palette: { ink: "#231b45", accent: "#17a398", glow: "#ffd166" },
      backdrop, floor,
      cover: coverFrame("#241a52", "#ffd166", cut(`<g transform="translate(-66 -34) scale(0.6)">` + tuk.replace(/<svg[^>]*>|<\/svg>/g, "") + `</g>`, 2), 45),
      coverInk: "#fff1c9",
      layers: [
        { x: 260, d: 70, w: 520, h: 210, svg: skyline },
        { x: 260, d: 150, w: 190, h: 230, svg: treeSvg },
        { x: 150, d: 255, w: 220, h: 130, svg: tuk },
        { x: 415, d: 290, w: 120, h: 100, svg: elephant },
        { x: 260, d: 345, w: 520, h: 42, svg: lightsSvg },
      ],
    };
  }

  const makers = { forest, gingerbread, tuktuk };
  G.designs = {
    W, H,
    ids: Object.keys(makers),
    make(id) { return (makers[id] || forest)(); },
    // Designs in their own files register here (see design-temple.js).
    add(id, maker) { makers[id] = maker; if (!this.ids.includes(id)) this.ids.push(id); },
  };
})(window.Greeting = window.Greeting || {});
