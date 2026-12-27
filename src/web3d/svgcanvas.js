/* Draws a design's SVG onto a canvas, shape by shape.
 *
 * Loading the SVG as an image would be shorter, but Samsung Internet's dark mode turns dark colours into light ones
 * in every SVG image, and a page cannot switch that off. It leaves what is drawn on a canvas alone.
 *
 * It knows the parts of SVG the designs use, with colours and sizes in attributes, and throws on any other element. */

const STYLE = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "paint-order"];
const SHAPES = new Set(["path", "rect", "circle", "ellipse", "line"]);
const UNSEEN = new Set(["defs", "clipPath", "linearGradient", "radialGradient"]);

const list = (text) => (text || "").match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)?.map(Number) || [];
function num(el, name, missing = 0) {
  const v = el.getAttribute(name);
  return v === null ? missing : v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v);
}

function matrixOf(text) {
  const m = new DOMMatrix();
  for (const [, name, args] of (text || "").matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const [a, b = 0, c = 0, ...rest] = list(args);
    if (name === "translate") m.translateSelf(a, b);
    else if (name === "scale") m.scaleSelf(a, list(args).length > 1 ? b : a);
    else if (name === "rotate") m.translateSelf(b, c).rotateSelf(a).translateSelf(-b, -c);
    else if (name === "matrix") m.multiplySelf(new DOMMatrix([a, b, c, ...rest]));
    else throw new Error("svgcanvas cannot apply " + name);
  }
  return m;
}

function outline(el) {
  const p = new Path2D(), n = (name) => num(el, name);
  switch (el.nodeName) {
    case "path": return new Path2D(el.getAttribute("d"));
    case "circle": p.arc(n("cx"), n("cy"), n("r"), 0, 2 * Math.PI); break;
    case "ellipse": p.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), 0, 0, 2 * Math.PI); break;
    case "line": p.moveTo(n("x1"), n("y1")); p.lineTo(n("x2"), n("y2")); return p;
    case "rect": {
      const x = n("x"), y = n("y"), w = n("width"), h = n("height");
      const rx = Math.min(num(el, "rx", n("ry")), w / 2), ry = Math.min(num(el, "ry", n("rx")), h / 2);
      if (!(rx > 0 && ry > 0)) { p.rect(x, y, w, h); return p; }
      const turn = (dx, dy) => `a${rx} ${ry} 0 0 1 ${dx} ${dy}`;
      return new Path2D(`M${x + rx} ${y}H${x + w - rx}${turn(rx, ry)}V${y + h - ry}${turn(-rx, ry)}H${x + rx}${turn(-rx, -ry)}V${y + ry}${turn(rx, -ry)}Z`);
    }
  }
  p.closePath();
  return p;
}

/* The box around a shape, which a gradient is measured against. */
function boxOf(el) {
  const n = (name) => num(el, name);
  if (el.nodeName === "rect") return [n("x"), n("y"), n("width"), n("height")];
  if (el.nodeName === "circle") return [n("cx") - n("r"), n("cy") - n("r"), 2 * n("r"), 2 * n("r")];
  // Only a shape that is in the page can be measured.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("style", "position:absolute;width:0;height:0;visibility:hidden");
  const shape = svg.appendChild(document.importNode(el, false));
  document.body.appendChild(svg);
  const b = shape.getBBox();
  svg.remove();
  return [b.x, b.y, b.width, b.height];
}

function stopColor(stop) {
  const hex = stop.getAttribute("stop-color").slice(1), wide = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(wide.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${num(stop, "stop-opacity", 1)})`;
}

function fillGradient(ctx, path, el, gradient) {
  const own = gradient.getAttribute("gradientUnits") === "userSpaceOnUse";
  const [x, y, w, h] = own ? [0, 0, 1, 1] : boxOf(el);
  const space = new DOMMatrix([w, 0, 0, h, x, y]).multiplySelf(matrixOf(gradient.getAttribute("gradientTransform")));
  const n = (name, missing) => num(gradient, name, missing);
  const paint = gradient.nodeName === "linearGradient"
    ? ctx.createLinearGradient(n("x1"), n("y1"), n("x2", 1), n("y2"))
    : ctx.createRadialGradient(n("cx", 0.5), n("cy", 0.5), 0, n("cx", 0.5), n("cy", 0.5), n("r", 0.5));
  for (const stop of gradient.children) paint.addColorStop(num(stop, "offset"), stopColor(stop));
  // Paint in the gradient's own space, with the shape moved the other way so that it stays where it is.
  const moved = new Path2D();
  moved.addPath(path, space.inverse());
  ctx.save();
  ctx.transform(space.a, space.b, space.c, space.d, space.e, space.f);
  ctx.fillStyle = paint;
  ctx.fill(moved);
  ctx.restore();
}

/* `images` holds the loaded picture for each href; a picture that is missing is left out. */
export function drawSvg(root, canvas, images) {
  const [, , width, height] = list(root.getAttribute("viewBox"));
  const byId = new Map(Array.from(root.querySelectorAll("[id]"), (el) => [el.id, el]));
  const target = (ref) => byId.get((ref || "").replace(/^url\(#|^#|\)$/g, ""));

  function drawShape(ctx, el, style) {
    const path = outline(el);
    const fill = () => {
      const color = style.fill ?? "#000";
      if (color === "none" || el.nodeName === "line") return;
      if (color.startsWith("url(")) return fillGradient(ctx, path, el, target(color));
      ctx.fillStyle = color;
      ctx.fill(path);
    };
    const stroke = () => {
      if (!style.stroke || style.stroke === "none") return;
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = parseFloat(style["stroke-width"] ?? 1);
      ctx.lineCap = style["stroke-linecap"] || "butt";
      ctx.lineJoin = style["stroke-linejoin"] || "miter";
      ctx.miterLimit = 4;
      ctx.setLineDash(list(style["stroke-dasharray"]));
      ctx.stroke(path);
    };
    if ((style["paint-order"] || "").startsWith("stroke")) { stroke(); fill(); } else { fill(); stroke(); }
  }

  function drawImage(ctx, el) {
    const img = images.get(el.getAttribute("href"));
    if (!img) return;
    const x = num(el, "x"), y = num(el, "y"), w = num(el, "width"), h = num(el, "height"), fit = el.getAttribute("preserveAspectRatio") || "";
    if (fit === "none") return ctx.drawImage(img, x, y, w, h);
    const slice = fit.endsWith("slice"), k = Math[slice ? "max" : "min"](w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    ctx.save();
    if (slice) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    ctx.restore();
  }

  function draw(ctx, el, inherited) {
    if (UNSEEN.has(el.nodeName)) return;
    const opacity = num(el, "opacity", 1);
    if (opacity <= 0) return;
    const style = { ...inherited };
    for (const name of STYLE) if (el.hasAttribute(name)) style[name] = el.getAttribute(name);

    ctx.save();
    const m = matrixOf(el.getAttribute("transform"));
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    const clip = target(el.getAttribute("clip-path"));
    if (clip) {
      const opening = new Path2D();
      for (const shape of clip.children) opening.addPath(outline(shape), matrixOf(shape.getAttribute("transform")));
      ctx.clip(opening);
    }
    // Parts that overlap must not show through each other, so they are drawn together first and then faded as one.
    const layered = opacity < 1 && (!SHAPES.has(el.nodeName) || (style.stroke && style.stroke !== "none" && style.fill !== "none"));
    let to = ctx;
    if (layered) {
      const layer = document.createElement("canvas");
      layer.width = canvas.width; layer.height = canvas.height;
      to = layer.getContext("2d");
      to.imageSmoothingQuality = ctx.imageSmoothingQuality;
      to.setTransform(ctx.getTransform());
    } else ctx.globalAlpha = opacity;

    if (SHAPES.has(el.nodeName)) drawShape(to, el, style);
    else if (el.nodeName === "g") for (const child of el.children) draw(to, child, style);
    else if (el.nodeName === "image") drawImage(to, el);
    else if (el.nodeName === "use") {
      const used = target(el.getAttribute("href"));
      to.translate(num(el, "x"), num(el, "y"));
      if (used) draw(to, used, style);
    } else throw new Error("svgcanvas cannot draw <" + el.nodeName + ">");

    if (layered) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = opacity;
      ctx.drawImage(to.canvas, 0, 0);
    }
    ctx.restore();
  }

  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.scale(canvas.width / width, canvas.height / height);
  const style = {};
  for (const name of STYLE) if (root.hasAttribute(name)) style[name] = root.getAttribute(name);
  for (const child of root.children) draw(ctx, child, style);
}
