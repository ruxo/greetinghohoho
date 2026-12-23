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

  function paint(canvas, design, card) {
    const { lang, greeting } = card;
    const text = G.i18n.greetingText(lang, greeting);
    canvas.width = width * 3;
    canvas.height = height * 3;
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
    const frame = ctx.createLinearGradient(0, 0, width, height);
    frame.addColorStop(0, "#f8d693");
    frame.addColorStop(0.28, "#a15b2e");
    frame.addColorStop(0.52, "#edba68");
    frame.addColorStop(0.7, "#975326");
    frame.addColorStop(1, "#f9d78e");
    outline(ctx, 1);
    ctx.fillStyle = frame;
    ctx.fill();
    outline(ctx, 5);
    ctx.strokeStyle = "#ffe1a5";
    ctx.stroke();
    outline(ctx, 20);
    const board = ctx.createLinearGradient(0, 20, 0, 92);
    const [light, dark] = greeting === "new-year" ? ["#414774", "#1d213a"] : palettes[design] || palettes.forest;
    board.addColorStop(0, light);
    board.addColorStop(1, dark);
    ctx.fillStyle = board;
    ctx.fill();
    ctx.strokeStyle = "#542c1b";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#693c26";
    for (const [x, y] of bulbs) {
      ctx.beginPath();
      ctx.arc(x, y, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f1c67a";
    star(ctx, 52, 52);
    star(ctx, 316, 52);
    ctx.font = lang === "th" ? '600 17px Mali, sans-serif' : 'italic 23px Georgia, serif';
    ctx.fillText(text.lead, width / 2, 37, 224);
    ctx.font = lang === "th" ? '600 30px Mali, sans-serif' : 'bold 34px Georgia, serif';
    ctx.fillStyle = "#34190f";
    ctx.fillText(text.main, width / 2 + 1, 68, 244);
    ctx.fillStyle = "#fff1ce";
    ctx.fillText(text.main, width / 2, 66, 244);
    return canvas;
  }

  G.marquee = { width, height, top, bulbs, paint };
})(window.Greeting = window.Greeting || {});
