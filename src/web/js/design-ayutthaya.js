/* Fireworks over a riverside temple in Ayutthaya. The halls, the quay and the river are cut out of one painting
 * (1672 x 941); the trees, the water plants and the clear night sky come from a second one of the same view
 * (1445 x 1088). Each piece is a picture of its own in art/, with what nearer pieces hide painted in. */
(function (G) {
  "use strict";
  const { W, H } = G.designs;
  const base = document.currentScript.src;
  const LEFT = 130, K = W / 1400; // the card shows 1400 painting pixels, from this one on
  const paper = "#f3dca6", gold = "#f0c56c", night = "#0a1534", lamplight = "#ffd08a";
  const SHORE = 138; // where the river starts, in card pixels from the fold
  let nextID = 0;

  const n = (value) => value.toFixed(1);
  const art = (name) => new URL(`../art/ayutthaya${name}.webp`, base).href;
  const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
  const image = (name, x, y, w, h) => `<image href="${art(name)}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none"/>`;

  // Lamps in painting pixels, with their size. The 3D card lights them up.
  const FAR_LAMPS = [[1264, 467, 6], [1338, 473, 5]];
  const HALL_LAMPS = [768, 777, 797, 806, 817, 826].map((x) => [x, 451, 4]);
  const QUAY_LAMPS = [
    ...[251, 296, 342, 386, 428, 471, 510, 551, 590, 627, 666, 702, 736, 772, 807, 840, 874, 905, 935, 967, 989, 1010, 1032, 1077, 1098, 1117, 1137, 1154, 1171, 1193, 1205, 1216].map((x) => [x, 509, 2.6]),
    [236, 476, 4.5], [372, 480, 4], [498, 481, 4], [612, 483, 4], [722, 484, 4], [834, 485, 4], [912, 486, 4], [973, 486, 4], [972, 518, 5], [1052, 500, 4], [1063, 500, 5],
    [1104, 489, 4], [1138, 483, 4], [1169, 489, 4], [1180, 494, 6], [1226, 502, 4], [1246, 500, 6], [1300, 503, 4], [1312, 502, 3.5], [1360, 505, 5], [1396, 505, 4], [1420, 507, 5], [1445, 482, 7],
  ];

  /* A standing piece cut to the size w x h, its middle at x. The picture hides the lamps drawn under it, which only
   * tell the 3D card where to glow; the unseen sheet of paper gives that card its finish. */
  function piece(name, x, d, w, h, lamps = "") {
    const wide = Math.ceil(w), high = Math.ceil(h);
    return { x, d, w: wide, h: high, svg: svg(wide, high, `<rect width="${wide}" height="${high}" fill="${paper}" opacity="0"/>${lamps}${image("-" + name, 0, 0, wide, high)}`) };
  }
  /* The box x0..x1, y0..y1 of the painting, standing where the painting has it, `tall` times as high. */
  function hall(name, [x0, y0, x1, y1], d, tall, lamps = []) {
    const light = lamps.map(([x, y, r]) => `<circle cx="${n((x - x0) * K)}" cy="${n((y - y0) * K * tall)}" r="${n(r * K)}" fill="${lamplight}"/>`).join("");
    return piece(name, ((x0 + x1) / 2 - LEFT) * K, d, (x1 - x0) * K, (y1 - y0) * K * tall, light);
  }

  function river() {
    const id = "ayutthaya-" + ++nextID;
    return svg(W, H, `<defs><linearGradient id="${id}" x2="0" y2="100%"><stop offset="0" stop-color="#0d1820"/><stop offset="1" stop-color="#24313a"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="${night}"/><rect width="${W}" height="${SHORE + 1}" fill="url(#${id})"/>${image("-river", 0, SHORE, W, H - SHORE)}`);
  }

  /* The night sky, lighter towards the horizon. */
  function sky() {
    const id = "ayutthaya-" + ++nextID;
    return svg(W, H, `<defs><linearGradient id="${id}" x2="0" y2="100%"><stop offset=".5" stop-color="#2f66bd" stop-opacity="0"/><stop offset=".86" stop-color="#2f66bd" stop-opacity=".8"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="${night}"/>${image("-sky", 0, 0, W, 336)}<rect width="${W}" height="${H}" fill="url(#${id})"/>`);
  }

  /* A frame whose corners step in twice, as on the pillars and chedis of Ayutthaya. */
  function steppedFrame(inset, step) {
    const s = step, right = W - inset - 2 * s, bottom = H - inset - 2 * s;
    return `M${inset + 2 * s} ${inset}H${right}v${s}h${s}v${s}h${s}V${bottom}h${-s}v${s}h${-s}v${s}H${inset + 2 * s}v${-s}h${-s}v${-s}h${-s}V${inset + 2 * s}h${s}v${-s}h${s}Z`;
  }
  /* The cover is the whole painting, with the title over the dark end of the river. */
  function cover() {
    const id = "ayutthaya-" + ++nextID;
    return svg(W, H, `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" y1="172" x2="0" y2="${H}"><stop offset="0" stop-color="${night}" stop-opacity="0"/><stop offset=".07" stop-color="${night}" stop-opacity=".78"/><stop offset=".2" stop-color="${night}" stop-opacity=".93"/><stop offset=".5" stop-color="${night}"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="${night}"/>${image("", -8, -12, W + 16, (W + 16) * 941 / 1672)}<rect y="172" width="${W}" height="${H - 172}" fill="url(#${id})"/>
      <path d="${steppedFrame(13, 9)}" fill="none" stroke="${gold}" stroke-width="2.6"/><path d="${steppedFrame(20, 8)}" fill="none" stroke="${gold}" stroke-width=".9" opacity=".8"/>`);
  }

  function ayutthaya() {
    return {
      id: "ayutthaya",
      palette: { ink: "#1f2a4a" },
      thumbnail: svg(W, 300, image("", -8, -2, 540, 304)),
      backdrop: sky(),
      floor: river(),
      cover: cover(),
      coverInk: "#ffe9b8",
      fineEdges: true,
      // Where shells burst on the back wall and beyond its edges, clear of the message: x and y in card pixels from
      // the wall's top left corner, how far off the wall, how wide, and the colour. The order is the order they fire in.
      fireworks: [
        { x: 482, y: -8, lift: 24, r: 156, color: "#ffb84a" },
        { x: 14, y: 18, lift: 20, r: 124, color: "#ff5468" },
        { x: 190, y: -40, lift: 12, r: 88, color: "#7d72ff" },
        { x: 584, y: 138, lift: 40, r: 84, color: "#7d72ff" },
        { x: 326, y: -30, lift: 12, r: 64, color: "#ff6a7c" },
        { x: -66, y: 158, lift: 40, r: 80, color: "#ffb84a" },
        { x: 548, y: 246, lift: 34, r: 56, color: "#ff5468" },
      ],
      layers: [
        hall("far", [130, 345, 1530, 505], 46, 1.1, FAR_LAMPS),
        hall("main", [544, 228, 878, 505], 78, 1.2, HALL_LAMPS),
        hall("right", [834, 387, 1115, 505], 92, 1.2),
        hall("left", [242, 318, 594, 505], 104, 1.2),
        hall("middle", [564, 323, 766, 505], 116, 1.2),
        hall("quay", [130, 353, 1528, 571], SHORE + 4, 1, QUAY_LAMPS),
        piece("treeLeft", 39, 166, 78, 126),
        piece("treeRight", W - 25, 172, 50, 77),
        piece("plantA", 128, 236, 40, 19),
        piece("plantB", 352, 276, 44, 25),
        piece("plantC", 452, 330, 62, 27),
      ],
    };
  }

  G.designs.add("ayutthaya", ayutthaya);
})(window.Greeting = window.Greeting || {});
