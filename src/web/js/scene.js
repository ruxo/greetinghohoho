/* The 3D pop-up card, built from plain HTML and CSS 3D transforms.
 * Text stays real page text, so Thai shapes and wraps the way the browser does it best.
 *
 *   const c = Greeting.scene.create(hostElement, { interactive: true });
 *   c.setCard({ design, lang, to, message, from, photoUrl, writtenAt, timeZone });
 *   c.toggle();
 */
(function (G) {
  "use strict";
  const { W, H } = G.designs;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function el(tag, cls, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  /* Put text into el, letting Thai break between words.
   * Thai has no spaces, so we mark word boundaries with <wbr> using Intl.Segmenter. */
  function setText(target, text, lang) {
    target.textContent = "";
    const seg = (typeof Intl !== "undefined" && Intl.Segmenter) ? new Intl.Segmenter(lang === "th" ? "th" : "en", { granularity: "word" }) : null;
    const thai = /[\u0E00-\u0E7F]/;
    String(text || "").split("\n").forEach((line, i) => {
      if (i > 0) target.appendChild(document.createElement("br"));
      if (!seg || !thai.test(line)) { target.appendChild(document.createTextNode(line)); return; }
      let prevThai = false;
      for (const s of seg.segment(line)) {
        const isThai = thai.test(s.segment);
        if (isThai && prevThai) target.appendChild(document.createElement("wbr"));
        target.appendChild(document.createTextNode(s.segment));
        prevThai = isThai;
      }
    });
  }

  function formatWritten(card) {
    if (!card.writtenAt) return "";
    const d = new Date(card.writtenAt);
    if (isNaN(d)) return "";
    const opts = { dateStyle: "long", timeStyle: "short" };
    try {
      return new Intl.DateTimeFormat(card.lang === "th" ? "th-TH" : "en-GB", { ...opts, timeZone: card.timeZone || undefined }).format(d);
    } catch (_) {
      return new Intl.DateTimeFormat(card.lang === "th" ? "th-TH" : "en-GB", opts).format(d);
    }
  }

  /* Shrink the font until the note's content fits its box. */
  function fitText(box, content, max, min) {
    let lo = min, hi = max, best = min;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      content.style.fontSize = mid + "px";
      if (content.scrollHeight <= box.clientHeight && content.scrollWidth <= box.clientWidth + 1) { best = mid; lo = mid; } else { hi = mid; }
    }
    content.style.fontSize = best + "px";
    return best;
  }

  function createFlat(host, options) {
    const opt = Object.assign({ interactive: true, onToggle: null, compact: false }, options);
    host.classList.add("stage");
    if (opt.compact) host.classList.add("compact");
    host.textContent = "";
    el("div", "room", host);
    const lights = el("div", "string-lights", host);
    for (let i = 0; i < 18; i++) el("i", "", lights).style.setProperty("--i", i);
    const viewport = el("div", "viewport", host);
    const world = el("div", "world", viewport);
    el("div", "table", world);
    const card = el("div", "card3d", world);
    card.style.width = W + "px";
    card.style.height = H + "px";
    const snowCanvas = el("canvas", "snow", host);
    const snow = G.snow ? G.snow.start(snowCanvas) : null;

    let state = { p: 0, from: 0, to: 0, t0: 0, dur: 1800, yaw: 0, drag: null, raf: 0, layers: [], data: null };
    let parts = null;

    function build(cardData) {
      const design = G.designs.make(cardData.design);
      const lang = cardData.lang === "th" ? "th" : "en";
      card.textContent = "";
      card.dataset.design = design.id;

      const base = el("div", "panel base", card);
      const floor = el("div", "face inside", base);
      floor.innerHTML = design.floor;
      if (G.fx) G.fx.decorate(floor, design.floor, design.id, true);

      const layers = design.layers.map((L, i) => {
        const e = el("div", "layer", card);
        e.style.width = L.w + "px";
        e.style.height = L.h + "px";
        e.style.left = (L.x - L.w / 2) + "px";
        e.style.top = (L.d - L.h) + "px";
        e.innerHTML = L.svg;
        if (G.fx) G.fx.decorate(e, L.svg, design.id, false);
        // A soft shadow the piece casts back onto the floor once it stands.
        let cast = null;
        if (G.fx) {
          cast = G.fx.castShadow(L.svg);
          const sh = Math.min(L.h * 0.42, L.d);
          cast.style.cssText += `;left:${L.x - L.w / 2}px;top:${L.d - sh}px;width:${L.w}px;height:${sh}px`;
          card.insertBefore(cast, e);
        }
        // Lie flat toward the front if there is room, otherwise toward the spine.
        const front = L.h <= H - L.d;
        return { e, cast, front, delay: 0.1 + i * 0.05, z: i };
      });

      const back = el("div", "panel back", card);
      const inside = el("div", "face inside", back);
      inside.innerHTML = design.backdrop;
      if (G.fx) G.fx.decorate(inside, design.backdrop, design.id, true);
      el("div", "wall-ao", inside);
      const shade = el("div", "shade", back);
      const outside = el("div", "face outside", back);
      outside.innerHTML = design.cover;
      if (G.fx) G.fx.decorate(outside, design.cover, design.id, true);
      const coverText = el("div", "cover-text", outside);
      coverText.lang = lang;
      coverText.style.color = design.coverInk;
      const ct = el("div", "cover-title", coverText);
      setText(ct, G.i18n.t(lang, "coverTitle"), lang);
      const cy = el("div", "cover-sub", coverText);
      setText(cy, G.i18n.t(lang, "coverYear"), lang);
      if (cardData.to) {
        const cf = el("div", "cover-for", coverText);
        setText(cf, G.i18n.t(lang, "coverFor", { to: cardData.to }), lang);
      }

      // The note on the back wall holds the message.
      const note = el("div", "note" + (cardData.photoUrl ? " has-photo" : ""), inside);
      note.lang = lang;
      note.style.setProperty("--ink", design.palette.ink);
      if (cardData.photoUrl) {
        const pol = el("div", "polaroid", note);
        const img = el("img", "", pol);
        img.alt = "";
        img.decoding = "async";
        img.src = cardData.photoUrl;
        img.addEventListener("load", () => refit());
      }
      const box = el("div", "note-box", note);
      const content = el("div", "note-text", box);
      if (cardData.to) setText(el("p", "dear", content), G.i18n.t(lang, "dear", { to: cardData.to }), lang);
      setText(el("p", "msg", content), cardData.message || "", lang);
      if (cardData.from) setText(el("p", "sign", content), G.i18n.t(lang, "signed", { from: cardData.from }), lang);
      const when = formatWritten(cardData);
      if (when) setText(el("p", "date", content), when, lang);

      parts = { base, back, shade, inside, outside, layers, box, content };
      state.layers = layers;
      refit();
      apply();
    }

    function refit() {
      if (!parts) return;
      const go = () => fitText(parts.box, parts.content, 26, 9);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
    }

    function layout() {
      const r = host.getBoundingClientRect();
      const s = clamp(Math.min(r.width / 660, r.height / 800), 0.3, 1.5);
      world.style.setProperty("--s", s.toFixed(3));
    }

    function apply() {
      const p = state.p;
      const e = ease(p);
      const tilt = 52 + 12 * e;
      const sway = reduceMotion() ? 0 : Math.sin(performance.now() / 2600) * 1.5;
      // The light: foil and rainbow sheen slide as the card turns and opens, and drift slowly.
      const t = performance.now() / 1000;
      const sx = 50 + state.yaw * 1.6 + (reduceMotion() ? 0 : Math.sin(t * 0.45) * 22) + e * 18;
      host.style.setProperty("--sx", sx.toFixed(2));
      world.style.transform = `translateY(calc(var(--s) * ${(-20 + 150 * e).toFixed(1)}px)) scale(var(--s)) rotateX(${tilt.toFixed(2)}deg) rotateZ(${(state.yaw + sway).toFixed(2)}deg)`;
      if (!parts) return;
      const a = -180 + 90 * e;
      parts.back.style.transform = `translateZ(1.5px) rotateX(${a.toFixed(2)}deg)`;
      // Show the side of the back panel that faces the viewer. Browsers don't all honour
      // backface-visibility once a face holds blended or masked layers, so decide it here:
      // the inside faces the camera when the panel's angle plus the table tilt passes -90°.
      const insideShows = a + tilt > -90;
      parts.inside.style.visibility = insideShows ? "visible" : "hidden";
      parts.outside.style.visibility = insideShows ? "hidden" : "visible";
      parts.shade.style.visibility = insideShows ? "visible" : "hidden";
      parts.shade.style.opacity = (0.55 * (1 - e)).toFixed(3);
      for (const L of parts.layers) {
        const lp = ease(clamp((p - L.delay) / 0.62, 0, 1));
        const a = L.front ? -180 + 90 * lp : -90 * lp;
        L.e.style.transform = `translateZ(${(0.2 + L.z * 0.1).toFixed(1)}px) rotateX(${a.toFixed(2)}deg)`;
        L.e.style.visibility = p > 0.02 ? "visible" : "hidden";
        L.e.style.filter = `brightness(${(0.55 + 0.45 * lp).toFixed(3)})`;
        if (L.cast) {
          L.cast.style.opacity = (0.32 * lp * lp).toFixed(3);
          L.cast.style.transform = `translateZ(0.05px) scaleY(${(0.15 + 0.85 * lp).toFixed(3)})`;
        }
      }
      host.classList.toggle("is-open", p > 0.5);
    }

    function frame(now) {
      if (state.t0) {
        const t = clamp((now - state.t0) / state.dur, 0, 1);
        state.p = state.from + (state.to - state.from) * t;
        if (t >= 1) state.t0 = 0;
      }
      apply();
      state.raf = requestAnimationFrame(frame);
    }

    function go(to) {
      if (state.to === to && !state.t0) return;
      state.from = state.p;
      state.to = to;
      state.dur = reduceMotion() ? 1 : 1900 * Math.abs(to - state.p) + 100;
      state.t0 = performance.now();
      if (opt.onToggle) opt.onToggle(to === 1);
    }

    // Tap to open or close; drag sideways to turn the table.
    if (opt.interactive) {
      host.addEventListener("pointerdown", (ev) => {
        if (ev.target.closest("button, a, input, textarea, select, label")) return;
        state.drag = { x: ev.clientX, yaw: state.yaw, moved: false, id: ev.pointerId };
      });
      host.addEventListener("pointermove", (ev) => {
        const d = state.drag;
        if (!d || d.id !== ev.pointerId) return;
        const dx = ev.clientX - d.x;
        if (Math.abs(dx) > 6) d.moved = true;
        if (d.moved) state.yaw = clamp(d.yaw - dx * 0.15, -35, 35);
      });
      const end = (ev) => {
        const d = state.drag;
        state.drag = null;
        if (!d || d.id !== ev.pointerId || d.moved) return;
        go(state.to === 1 ? 0 : 1);
      };
      host.addEventListener("pointerup", end);
      host.addEventListener("pointercancel", () => { state.drag = null; });
      host.tabIndex = 0;
      host.setAttribute("role", "button");
      host.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(state.to === 1 ? 0 : 1); }
      });
    }

    const ro = new ResizeObserver(() => layout());
    ro.observe(host);
    layout();
    state.raf = requestAnimationFrame(frame);

    return {
      setCard(data) { state.data = data; build(data); },
      open() { go(1); },
      close() { go(0); },
      toggle() { go(state.to === 1 ? 0 : 1); },
      isOpen() { return state.to === 1; },
      jump(p) { state.p = state.from = state.to = p; state.t0 = 0; apply(); },
      refit,
      destroy() { cancelAnimationFrame(state.raf); ro.disconnect(); if (snow) snow.stop(); host.textContent = ""; },
    };
  }

  /* Real 3D when the browser can do WebGL; the flat CSS card otherwise. */
  function create(host, options) {
    if (G.scene3d && G.scene3d.supported()) {
      try { return G.scene3d.create(host, options); } catch (e) { console.error(e); }
    }
    return createFlat(host, options);
  }

  G.scene = { create, createFlat, setText, formatWritten };
})(window.Greeting = window.Greeting || {});
