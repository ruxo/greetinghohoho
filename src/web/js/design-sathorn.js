/* The towers of Sathorn, Bangkok, under storm clouds at dusk. Every piece is cut out of one painting (1448 x 1086)
 * and stands where the painting has it. Each piece is a picture of its own in art/, with what nearer pieces hide
 * painted in. */
(function (G) {
  "use strict";
  const { W, H } = G.designs;
  const base = document.currentScript.src;
  const K = W / 1448; // card pixels per painting pixel
  const paper = "#f6e3cf", gold = "#f2b872", dusk = "#1a2145", lamplight = "#ffc46b";
  let nextID = 0;

  const n = (value) => value.toFixed(1);
  const art = (name) => new URL(`../art/sathorn${name}.webp`, base).href;
  const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
  const image = (name, x, y, w, h) => `<image href="${art(name)}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none"/>`;

  // Lit windows in painting pixels: x, y, width, height. The 3D card makes them glow.
  const TOWER_LIGHTS = [[351, 637, 6, 7], [361, 637, 6, 7], [424, 541, 7, 9], [464, 631, 5, 6], [458, 658, 5, 6], [467, 658, 5, 6]];
  const BLOCK_LIGHTS = [[498, 803, 6, 7], [514, 804, 5, 7], [573, 806, 5, 7], [585, 805, 5, 7], [587, 858, 6, 6]];
  const BLACK_LIGHTS = [[1234, 721, 6, 6], [1245, 721, 6, 6]];

  /* A standing piece showing the box x0..x1, y0..y1 of the painting, `tall` times as high. The picture hides the
   * lights drawn under it, which only tell the 3D card where to glow; the unseen sheet of paper gives that card
   * its finish. */
  function piece(name, [x0, y0, x1, y1], d, tall = 1, lights = []) {
    const w = Math.ceil((x1 - x0) * K), h = Math.ceil((y1 - y0) * K * tall);
    const lit = lights.map(([x, y, a, b]) => `<rect x="${n((x - x0) * K)}" y="${n((y - y0) * K * tall)}" width="${n(a * K)}" height="${n(b * K * tall)}" fill="${lamplight}"/>`).join("");
    return { x: ((x0 + x1) / 2) * K, d, w, h, svg: svg(w, h, `<rect width="${w}" height="${h}" fill="${paper}" opacity="0"/>${lit}${image("-" + name, 0, 0, w, h)}`) };
  }

  /* The cover shows the skyline, with the title on the dusk below it. */
  function cover() {
    const id = "sathorn-" + ++nextID;
    const frame = (inset, corner) => `M${inset + corner} ${inset}H${W - inset - corner}L${W - inset} ${inset + corner}V${H - inset - corner}L${W - inset - corner} ${H - inset}H${inset + corner}L${inset} ${H - inset - corner}V${inset + corner}Z`;
    return svg(W, H, `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" y1="128" x2="0" y2="${H}"><stop offset="0" stop-color="${dusk}" stop-opacity="0"/><stop offset=".16" stop-color="${dusk}" stop-opacity=".82"/><stop offset=".3" stop-color="${dusk}" stop-opacity=".96"/><stop offset=".6" stop-color="${dusk}"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="${dusk}"/>${image("", 0, -62, W, 390)}<rect y="128" width="${W}" height="${H - 128}" fill="url(#${id})"/>
      <path d="${frame(13, 20)}" fill="none" stroke="${gold}" stroke-width="2.6"/><path d="${frame(20, 18)}" fill="none" stroke="${gold}" stroke-width=".9" opacity=".8"/>`);
  }

  function sathorn() {
    return {
      id: "sathorn",
      palette: { ink: "#232a4d" },
      thumbnail: svg(W, 300, image("", 0, -60, W, 390)),
      backdrop: svg(W, H, `<rect width="${W}" height="${H}" fill="${dusk}"/>${image("-sky", 0, 0, W, 380)}`),
      floor: svg(W, H, `<rect width="${W}" height="${H}" fill="#122a2c"/>${image("-ground", 0, 0, W, H)}`),
      cover: cover(),
      coverInk: "#ffe7c9",
      fineEdges: true,
      layers: [
        piece("far", [0, 511, 1448, 700], 22),
        piece("highrise", [1246, 309, 1448, 770], 70, .8),
        piece("spire", [863, 507, 1161, 780], 84),
        piece("midLeft", [0, 618, 316, 806], 98),
        piece("twins", [484, 460, 801, 810], 120),
        piece("black", [1119, 639, 1448, 965], 160, 1, BLACK_LIGHTS),
        piece("low", [634, 723, 862, 960], 176),
        piece("villas", [0, 784, 324, 960], 226),
        piece("tower", [270, 250, 503, 950], 240, .87, TOWER_LIGHTS), // low enough to leave the message in view
        piece("trees", [636, 843, 818, 990], 252),
        piece("block", [392, 678, 654, 1002], 272, 1, BLOCK_LIGHTS),
        piece("front", [0, 896, 509, 1080], 340),
        piece("office", [840, 575, 1116, 1070], 356),
        piece("pink", [1098, 782, 1448, 1086], 364),
      ],
    };
  }

  G.designs.add("sathorn", sathorn);
})(window.Greeting = window.Greeting || {});
