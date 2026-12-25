/* A country road winding towards a limestone mountain. Every piece is cut out of one square painting
 * (1254 x 1254) and stands where the painting has it, so the open card looks like the painting from the front.
 * Each piece is a picture of its own in art/, with what nearer pieces hide painted in. */
(function (G) {
  "use strict";
  const { W, H } = G.designs;
  const base = document.currentScript.src;
  const SIZE = 1254;
  const K = W / SIZE; // card pixels per painting pixel
  const paper = "#f7edd3", gold = "#f0c14b", asphalt = "#4b5468";
  // The ground, row 895 of the painting and below, lies on the floor from here to the front edge.
  const HORIZON = 895, FAR_EDGE = 92;
  let nextID = 0;

  const art = (name) => new URL(`../art/mountain-road${name}.webp`, base).href;
  const depthAt = (row) => FAR_EDGE + (row - HORIZON) / (SIZE - HORIZON) * (H - FAR_EDGE);
  const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
  const image = (name, x, y, w, h) => `<image href="${art(name)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;

  /* A standing piece showing the box x0..x1, y0..y1 of the painting. The mountains are lower than painted,
   * which keeps the message above them in view. The unseen sheet of paper gives the 3D card the finish. */
  function piece(name, [x0, y0, x1, y1], { d = depthAt(y1), wide = 1, high = .92 } = {}) {
    const w = Math.ceil((x1 - x0) * K * wide), h = Math.ceil((y1 - y0) * K * high);
    return {
      x: W / 2 + ((x0 + x1 - SIZE) / 2) * K * wide, d, w, h,
      svg: svg(w, h, `<rect width="${w}" height="${h}" fill="${paper}" opacity="0"/>${image("-" + name, 0, 0, w, h)}`),
    };
  }

  function floor() {
    const id = "mountain-road-" + ++nextID;
    return svg(W, H, `<defs><linearGradient id="${id}" x2="0" y2="100%"><stop offset="0" stop-color="#1c3f2c"/><stop offset="1" stop-color="#6d8a35"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="${asphalt}"/><rect width="${W}" height="${FAR_EDGE + 1}" fill="url(#${id})"/>${image("-ground", 0, FAR_EDGE, W, H - FAR_EDGE)}`);
  }

  /* The cover is a green highway sign with a view of the road, and the road's centre line below the title. */
  function cover() {
    const id = "mountain-road-" + ++nextID, view = `x="110" y="27" width="300" height="128" rx="14"`;
    const dashes = [0, 1, 2, 3, 4].map((i) => `<rect x="${68 + i * 82}" y="332" width="56" height="9" rx="1.5" fill="${gold}"/>`).join("");
    return svg(W, H, `<defs><linearGradient id="${id}" x2="0" y2="100%"><stop offset="0" stop-color="#14704a"/><stop offset="1" stop-color="#083f2c"/></linearGradient><clipPath id="${id}-view"><rect ${view}/></clipPath></defs>
      <rect width="${W}" height="${H}" fill="url(#${id})"/>
      <rect x="15" y="15" width="${W - 30}" height="${H - 30}" rx="22" fill="none" stroke="#f4f1e4" stroke-width="5"/>
      <path d="M17 312H${W - 17}V342Q${W - 17} 363 ${W - 38} 363H38Q17 363 17 342Z" fill="${asphalt}"/><path d="M17 312H${W - 17}" stroke="#f4f1e4" stroke-width="3"/>${dashes}
      <rect ${view} fill="#4aa0e8" stroke="#f4f1e4" stroke-width="7"/><g clip-path="url(#${id}-view)">${image("", 110, -80, 300, 300)}</g>`);
  }

  function mountainRoad() {
    return {
      id: "mountain-road",
      palette: { ink: "#21382f" },
      thumbnail: svg(W, 300, image("", 0, -112, W, W)),
      backdrop: svg(W, H, `<rect width="${W}" height="${H}" fill="#5eb0f0"/>${image("-sky", -128, 0, 777, 384)}`),
      floor: floor(),
      cover: cover(),
      coverInk: "#fff6dc",
      fineEdges: true,
      layers: [
        piece("ridges", [0, 341, 1254, 830], { d: 28, high: .5 }),
        piece("rock", [0, 423, 1148, 830], { d: 60, wide: .86, high: .66 }),
        piece("far", [0, 687, 1254, 906], { high: .82 }),
        piece("leftMid", [0, 798, 484, 975]),
        piece("rightMid", [687, 600, 1254, 1035]),
        piece("leftFront", [0, 861, 338, 1050]),
        piece("rightFront", [913, 691, 1254, 1092]),
        piece("nearLeft", [0, 1037, 120, 1126]),
        piece("nearRight", [1054, 1062, 1254, 1148]),
      ],
    };
  }

  G.designs.add("mountain-road", mountainRoad);
})(window.Greeting = window.Greeting || {});
