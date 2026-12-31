/* A big tree on a sunny beach, with an island and boats on the sea behind it. The tree, the island, the sky and the
 * floor come from one painting (1088 x 1445); the tree's crown is grown where the painting ends, so it stands whole. */
(function (G) {
  "use strict";
  const { W, H } = G.designs;
  const base = document.currentScript.src;
  const PICTURE = W * 1445 / 1088; // the whole painting's height at the card's width
  const paper = "#fbf3df", gold = "#f3cf7a", foam = "#f4fbff";
  let nextID = 0;

  const art = (name) => new URL(`../art/seaside${name}.webp`, base).href;
  const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
  const image = (name, x, y, w, h) => `<image href="${art(name)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;

  /* A standing piece. The unseen sheet of paper gives the 3D card its finish. */
  const piece = (name, x, d, w, h) => ({ x, d, w, h, svg: svg(w, h, `<rect width="${w}" height="${h}" fill="${paper}" opacity="0"/>${image("-" + name, 0, 0, w, h)}`) });

  /* The cover shows the shore, with the title on the waves below it. */
  function cover() {
    const id = "seaside-" + ++nextID;
    const wave = (y, rise, shift) => {
      let d = `M${-shift} ${y}`;
      for (let x = -shift; x < W; x += 104) d += `q26 ${-rise} 52 0t52 0`;
      return d;
    };
    const water = (y, rise, shift, fill) => `<path d="${wave(y, rise, shift)}V${H}H${-shift}Z" fill="${fill}"/>`;
    return svg(W, H, `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" y1="150" x2="0" y2="${H}"><stop offset="0" stop-color="#1470b4"/><stop offset="1" stop-color="#07335f"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="#2f93dc"/>${image("", 0, -314, W, PICTURE.toFixed(1))}
      ${water(144, 14, 30, foam)}${water(149, 14, 26, "#58b7e6")}${water(161, 13, 12, `url(#${id})`)}
      <path d="${wave(336, 9, 50)}" fill="none" stroke="${foam}" stroke-width="2" opacity=".35"/><path d="${wave(350, 9, 0)}" fill="none" stroke="${foam}" stroke-width="2" opacity=".25"/>
      <rect x="13" y="13" width="${W - 26}" height="${H - 26}" rx="14" fill="none" stroke="${gold}" stroke-width="2.6"/>`);
  }

  function seaside() {
    return {
      id: "seaside",
      palette: { ink: "#123f63" },
      thumbnail: svg(W, 300, image("", 0, -290, W, PICTURE.toFixed(1))),
      backdrop: svg(W, H, `<rect width="${W}" height="${H}" fill="#2f93dc"/>${image("-sky", 0, 0, W, H)}`),
      floor: svg(W, H, `<rect width="${W}" height="${H}" fill="#1b7fc0"/>${image("-ground", 0, 0, W, H)}`),
      cover: cover(),
      coverInk: "#fff6dc",
      fineEdges: true,
      layers: [
        piece("island", 322, 24, 340, 62),
        piece("sailboat", 268, 104, 30, 39),
        piece("yacht", 418, 150, 66, 28),
        piece("tree", 112, 334, 222, 352),
      ],
      note: { x: 206, w: 290 }, // beside the tree
    };
  }

  G.designs.add("seaside", seaside);
})(window.Greeting = window.Greeting || {});
