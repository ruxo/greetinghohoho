(function (G) {
  "use strict";
  const width = 368, height = 104, top = 12;
  const palettes = {
    forest: ["#245649", "#082a24"],
    gingerbread: ["#77363b", "#35151a"],
    tuktuk: ["#3f3d74", "#201630"],
    temple: ["#7d3529", "#3d1914"],
  };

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
  const bulbsFor = (design) => design === "riverfront" ? riverfrontBulbs : bulbs;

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

  function paint(canvas, design, card) {
    const { lang, greeting } = card;
    const text = G.i18n.greetingText(lang, greeting);
    canvas.width = width * 3;
    canvas.height = height * 3;
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
    const riverfront = design === "riverfront";
    const trace = riverfront ? riverfrontOutline : outline;
    const frame = ctx.createLinearGradient(0, 0, width, height);
    frame.addColorStop(0, "#f8d693");
    frame.addColorStop(0.28, "#a15b2e");
    frame.addColorStop(0.52, "#edba68");
    frame.addColorStop(0.7, "#975326");
    frame.addColorStop(1, "#f9d78e");
    trace(ctx, 1);
    ctx.fillStyle = frame;
    ctx.fill();
    trace(ctx, 5);
    ctx.strokeStyle = "#ffe1a5";
    ctx.stroke();
    trace(ctx, riverfront ? 16 : 20);
    const board = ctx.createLinearGradient(0, 20, 0, 92);
    const [light, dark] = riverfront ? ["#244c65", "#102939"] :
      greeting === "new-year" ? ["#414774", "#1d213a"] : palettes[design] || palettes.forest;
    board.addColorStop(0, light);
    board.addColorStop(1, dark);
    ctx.fillStyle = board;
    ctx.fill();
    ctx.strokeStyle = "#542c1b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#693c26";
    for (const [x, y] of bulbsFor(design)) {
      ctx.beginPath();
      ctx.arc(x, y, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f1c67a";
    if (riverfront) {
      riverfrontDetail(ctx);
    } else {
      star(ctx, 52, 52);
      star(ctx, 316, 52);
    }
    ctx.font = lang === "th" ? '600 17px Mali, sans-serif' : 'italic 23px Georgia, serif';
    ctx.fillText(text.lead, width / 2, 37, 224);
    ctx.font = lang === "th" ? '600 30px Mali, sans-serif' : 'bold 34px Georgia, serif';
    const baseline = riverfront ? 62 : 66;
    ctx.fillStyle = "#34190f";
    ctx.fillText(text.main, width / 2 + 1, baseline + 2, riverfront ? 188 : 244);
    ctx.fillStyle = "#fff1ce";
    ctx.fillText(text.main, width / 2, baseline, riverfront ? 188 : 244);
    return canvas;
  }

  G.marquee = { width, height, top, bulbsFor, paint };
})(window.Greeting = window.Greeting || {});
