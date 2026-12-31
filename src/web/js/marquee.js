(function (G) {
  "use strict";
  const width = 368, height = 104, top = 12;
  const palettes = {
    forest: ["#245649", "#082a24"],
    gingerbread: ["#77363b", "#35151a"],
    tuktuk: ["#3f3d74", "#201630"],
    temple: ["#7d3529", "#3d1914"],
    lanna: ["#96261f", "#4a1013"],
    chiangmai: ["#17686a", "#0a3a40"],
    "chiangmai-real": ["#6b2036", "#38101f"],
    "mountain-road": ["#14704a", "#083f2c"],
    ayutthaya: ["#1f3f86", "#0d1b48"],
    sathorn: ["#7a4560", "#37203c"],
    seaside: ["#17638f", "#0a3354"],
  };

  // The designs of the old royal cities share the Lanna sign.
  const royal = new Set(["lanna", "chiangmai", "chiangmai-real", "ayutthaya"]);

  // Perimeter order lets both renderers light the bulbs in a loop.
  const bulbs = [];
  for (let x = 29; x <= 339; x += 31) bulbs.push([x, 12]);
  for (const y of [32, 52, 72]) bulbs.push([356, y]);
  for (let x = 339; x >= 29; x -= 31) bulbs.push([x, 92]);
  for (const y of [72, 52, 32]) bulbs.push([12, y]);
  const riverfrontBulbs = [
    [37, 25], [61, 25], [85, 25], [283, 25], [307, 25], [331, 25],
    [331, 79], [307, 79], [283, 79], [85, 79], [61, 79], [37, 79],
  ];
  // The Lanna sign's bulbs are the hearts of the flowers on its frame.
  const lannaBulbs = [
    [76, 16.5], [105, 16.5], [134, 16.5], [184, 9], [234, 16.5], [263, 16.5], [292, 16.5], [353, 52],
    [292, 87.5], [263, 87.5], [234, 87.5], [184, 94], [134, 87.5], [105, 87.5], [76, 87.5], [15, 52],
  ];
  const bulbsFor = (design) => design === "riverfront" ? riverfrontBulbs : royal.has(design) ? lannaBulbs : bulbs;

  /* How far the sign stands off the back wall, in card pixels, for opening progress p.
   * It lies flat until the card is well open, so nothing touches it while folding. */
  function liftFor(design, p) {
    if (!royal.has(design)) return 0;
    const t = Math.min(1, Math.max(0, (p - 0.55) / 0.4));
    return 30 * t * t * (3 - 2 * t);
  }

  function outline(ctx, inset) {
    const x = inset, y = inset, r = width - inset, b = height - inset;
    ctx.beginPath();
    ctx.moveTo(x + 18, y);
    ctx.lineTo(r - 18, y);
    ctx.lineTo(r, y + 18);
    ctx.lineTo(r, b - 18);
    ctx.lineTo(r - 18, b);
    ctx.lineTo(x + 18, b);
    ctx.lineTo(x, b - 18);
    ctx.lineTo(x, y + 18);
    ctx.closePath();
  }

  function star(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.quadraticCurveTo(x + 1, y - 1, x + 7, y);
    ctx.quadraticCurveTo(x + 1, y + 1, x, y + 8);
    ctx.quadraticCurveTo(x - 1, y + 1, x - 7, y);
    ctx.quadraticCurveTo(x - 1, y - 1, x, y - 8);
    ctx.fill();
  }

  function riverfrontOutline(ctx, inset) {
    const x = inset, r = width - inset, mid = width / 2;
    const top = inset + 19, bottom = height - inset - 19, center = height / 2;
    ctx.beginPath();
    ctx.moveTo(x, center);
    ctx.lineTo(x + 26, top);
    ctx.lineTo(mid - 74, top);
    ctx.quadraticCurveTo(mid, inset - 13, mid + 74, top);
    ctx.lineTo(r - 26, top);
    ctx.lineTo(r, center);
    ctx.lineTo(r - 26, bottom);
    ctx.lineTo(mid + 66, bottom);
    ctx.quadraticCurveTo(mid, height - inset + 10, mid - 66, bottom);
    ctx.lineTo(x + 26, bottom);
    ctx.closePath();
  }

  function riverfrontDetail(ctx) {
    ctx.strokeStyle = "#e5bd7c";
    ctx.lineWidth = 1.25;
    ctx.lineCap = "round";
    for (const x of [67, 301]) {
      for (const y of [48, 55]) {
        ctx.beginPath();
        ctx.moveTo(x - 14, y);
        ctx.quadraticCurveTo(x - 7, y - 5, x, y);
        ctx.quadraticCurveTo(x + 7, y + 5, x + 14, y);
        ctx.stroke();
      }
    }
  }

  /* The Lanna sign: gold leaf on lacquer, as on northern temple walls. */
  // A pointed crest above, stepped corners, and ends that taper to a point.
  const lannaShape = (() => {
    const half = "M184 1C180 9 168 11 152 11H62V17H52V23H43C36 34 22 43 3 52C22 61 36 70 43 81H52V87H62V93H152C168 93 180 95 184 103";
    const shape = new Path2D(half), mirror = new Path2D(half);
    shape.addPath(mirror, new DOMMatrix([-1, 0, 0, 1, width, 0]));
    return shape;
  })();
  // One flame of the kranok pattern: a curl at its foot and a swaying tip, 26 high.
  const flame = new Path2D("M0 0C7 -1 11 -6 10 -12C9.4 -17 5 -20 8 -27C1 -23 -2 -18 -.6 -13C.4 -9 -1 -6.6 -4 -6.8C-6.6 -7 -7 -10 -4.6 -10.8C-9 -12.4 -12 -7.6 -9.6 -3.6C-7.6 -.6 -3.4 .6 0 0Z");
  const vein = new Path2D("M1 -3C5.4 -4.6 7 -8.4 5.6 -12.6C4.8 -15.4 3.4 -17.4 4 -20.4");

  function kranok(ctx, x, y, size, turn, flip, rim) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -size : size, size);
    ctx.rotate(turn);
    if (rim) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2.4 / size;
      ctx.stroke(flame);
    }
    ctx.fill(flame);
    ctx.strokeStyle = "#7a3016";
    ctx.lineWidth = 0.9;
    ctx.stroke(vein);
    ctx.restore();
  }

  // The prajam yam: a flower of four pointed petals.
  function flower(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.moveTo(x - rx, y);
    ctx.quadraticCurveTo(x - rx * 0.35, y - ry * 0.15, x, y - ry);
    ctx.quadraticCurveTo(x + rx * 0.35, y - ry * 0.15, x + rx, y);
    ctx.quadraticCurveTo(x + rx * 0.35, y + ry * 0.15, x, y + ry);
    ctx.quadraticCurveTo(x - rx * 0.35, y + ry * 0.15, x - rx, y);
    ctx.fill();
  }

  /* Everything on one side of the Lanna sign; the other side is its mirror image. */
  function lannaSide(ctx, gold) {
    // flames that fill the corners outside the frame
    ctx.fillStyle = gold;
    kranok(ctx, 46, 24, 0.86, -0.75, false, "#5d2a14");
    kranok(ctx, 33, 33, 0.56, -0.95, false, "#5d2a14");
    ctx.save();
    ctx.translate(0, height);
    ctx.scale(1, -1);
    kranok(ctx, 46, 24, 0.86, -0.75, false, "#5d2a14");
    kranok(ctx, 33, 33, 0.56, -0.95, false, "#5d2a14");
    ctx.restore();
  }

  function lannaInlay(ctx) {
    ctx.fillStyle = "#f0c56c";
    // a lotus bud pointing at the words, with flames rising and falling from its foot
    ctx.beginPath();
    ctx.moveTo(48, 52);
    ctx.bezierCurveTo(54, 43, 66, 45, 79, 52);
    ctx.bezierCurveTo(66, 59, 54, 61, 48, 52);
    ctx.fill();
    for (const down of [false, true]) {
      ctx.save();
      if (down) { ctx.translate(0, 104); ctx.scale(1, -1); }
      kranok(ctx, 55, 45, 0.66, 0.35, false);
      kranok(ctx, 70, 41, 0.46, 0.75, false);
      kranok(ctx, 44, 47, 0.42, -0.35, false);
      ctx.restore();
    }
    ctx.strokeStyle = "#7a3016";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(53, 52);
    ctx.lineTo(72, 52);
    ctx.stroke();
  }

  function mirrored(ctx, draw) {
    draw();
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    draw();
    ctx.restore();
  }

  function lannaBoard(ctx, frame, board) {
    mirrored(ctx, () => lannaSide(ctx, frame));
    ctx.fillStyle = board;
    ctx.fill(lannaShape);
    ctx.save();
    ctx.clip(lannaShape);
    // a faint lattice of flowers in the lacquer
    ctx.fillStyle = "#f0c56c26";
    for (let row = 0, y = 28; y <= 78; y += 8, row++) {
      for (let x = 40 + (row % 2) * 8; x <= 330; x += 16) flower(ctx, x, y, 5, 3);
    }
    // the frame, from its inner edge out
    for (const [inset, style] of [[12.6, "#4a1a10"], [11.4, "#ffe1a5"], [10.4, frame], [1.6, "#ffe1a5"]]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = inset * 2;
      ctx.stroke(lannaShape);
    }
    ctx.restore();
    // flowers around the bulbs, with a small one between each pair
    for (const [x, y] of lannaBulbs) {
      const end = x < 20 || x > 348 || x === 184;
      ctx.fillStyle = "#7a2417";
      flower(ctx, x, y, end ? 9 : 12.5, end ? 8 : 6.6);
      ctx.fillStyle = "#ffe3a0";
      flower(ctx, x, y, end ? 7.4 : 10.8, end ? 6.4 : 5.4);
    }
    ctx.fillStyle = "#7a2417";
    for (const y of [16.5, 87.5]) for (const x of [90.5, 119.5, 248.5, 277.5]) flower(ctx, x, y, 2.6, 3.6);
    mirrored(ctx, () => lannaInlay(ctx));
  }

  function paint(canvas, design, card) {
    const { lang, greeting } = card;
    const text = G.i18n.greetingText(lang, greeting);
    canvas.width = width * 3;
    canvas.height = height * 3;
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
    const riverfront = design === "riverfront", lanna = royal.has(design);
    const trace = riverfront ? riverfrontOutline : outline;
    const frame = ctx.createLinearGradient(0, 0, width, height);
    frame.addColorStop(0, "#f8d693");
    frame.addColorStop(0.28, "#a15b2e");
    frame.addColorStop(0.52, "#edba68");
    frame.addColorStop(0.7, "#975326");
    frame.addColorStop(1, "#f9d78e");
    const board = ctx.createLinearGradient(0, 20, 0, 92);
    const [light, dark] = riverfront ? ["#244c65", "#102939"] :
      greeting === "new-year" ? ["#414774", "#1d213a"] : palettes[design] || palettes.forest;
    board.addColorStop(0, light);
    board.addColorStop(1, dark);
    if (lanna) lannaBoard(ctx, frame, board);
    else plainBoard(ctx, trace, frame, board, riverfront ? 16 : 20);

    ctx.fillStyle = "#693c26";
    for (const [x, y] of bulbsFor(design)) {
      ctx.beginPath();
      ctx.arc(x, y, lanna ? 3.8 : 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f1c67a";
    if (riverfront) {
      riverfrontDetail(ctx);
    } else if (!lanna) {
      star(ctx, 52, 52);
      star(ctx, 316, 52);
    }
    ctx.font = lang === "th" ? '600 17px Mali, sans-serif' : 'italic 23px Georgia, serif';
    ctx.fillText(text.lead, width / 2, lanna ? 36 : 37, 224);
    const mainFont = (size) => lang === "th" ? `600 ${size}px Mali, sans-serif` : `bold ${size}px Georgia, serif`;
    const size = lang === "th" ? 30 : 34;
    const baseline = riverfront ? 62 : lanna ? 64 : 66;
    const room = riverfront ? 180 : lanna ? 190 : 228;
    ctx.font = mainFont(size);
    const wide = ctx.measureText(text.main).width;
    if (wide > room) ctx.font = mainFont(size * room / wide); // a long word gets smaller, not squashed
    ctx.fillStyle = "#34190f";
    ctx.fillText(text.main, width / 2 + 1, baseline + 2);
    ctx.fillStyle = "#fff1ce";
    ctx.fillText(text.main, width / 2, baseline);
    return canvas;
  }

  function plainBoard(ctx, trace, frame, board, inset) {
    trace(ctx, 1);
    ctx.fillStyle = frame;
    ctx.fill();
    trace(ctx, 5);
    ctx.strokeStyle = "#ffe1a5";
    ctx.stroke();
    trace(ctx, inset);
    ctx.fillStyle = board;
    ctx.fill();
    ctx.strokeStyle = "#542c1b";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  G.marquee = { width, height, top, bulbsFor, liftFor, paint };
})(window.Greeting = window.Greeting || {});
