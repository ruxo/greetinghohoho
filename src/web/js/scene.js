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
  const lowerTilt = 10;
  const pitchOffset = (pitch, rise) => pitch * (pitch < 0 ? lowerTilt : rise);
  const flatTilt = (e) => 52 + 12 * e;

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

  function bindCardControls(host, surface, pose, riseForPose, toggle, interactive) {
    if (!interactive) return () => {};
    const events = new AbortController();
    const on = { signal: events.signal };
    let drag;
    function turn(yawDelta, tiltDelta) {
      pose.yaw = (pose.yaw + yawDelta) % 360;
      const rise = riseForPose();
      const offset = clamp(pitchOffset(pose.pitch, rise) + tiltDelta, -lowerTilt, rise);
      pose.pitch = offset / (offset < 0 ? lowerTilt : rise);
    }
    surface.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || drag || ev.target.closest("button, a, input, textarea, select, label")) return;
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false };
      surface.setPointerCapture(ev.pointerId);
    }, on);
    surface.addEventListener("pointermove", (ev) => {
      if (drag?.id !== ev.pointerId) return;
      const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) <= 6) return;
      drag.moved = true;
      drag.x = ev.clientX;
      drag.y = ev.clientY;
      host.classList.add("is-grabbing");
      turn(dx * 0.85, dy * 180 / Math.max(220, surface.clientHeight));
    }, on);
    function end(ev) {
      if (drag?.id !== ev.pointerId) return;
      const tap = ev.type === "pointerup" && !drag.moved;
      drag = null;
      host.classList.remove("is-grabbing");
      if (tap) toggle();
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) surface.addEventListener(type, end, on);
    host.tabIndex = 0;
    host.setAttribute("role", "button");
    host.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight ArrowUp ArrowDown Home");
    host.addEventListener("keydown", (ev) => {
      switch (ev.key) {
        case "Enter": case " ": toggle(); break;
        case "ArrowLeft": turn(-15, 0); break;
        case "ArrowRight": turn(15, 0); break;
        case "ArrowUp": turn(0, 6); break;
        case "ArrowDown": turn(0, -6); break;
        case "Home": pose.yaw = pose.pitch = 0; break;
        default: return;
      }
      ev.preventDefault();
    }, on);
    return () => { events.abort(); host.classList.remove("is-grabbing"); };
  }

  function createFlat(host, options) {
    const opt = Object.assign({ interactive: true, onToggle: null, compact: false }, options);
    host.classList.remove("stage3d");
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

    const pose = { yaw: 0, pitch: 0 };
    const state = { p: 0, from: 0, to: 0, t0: 0, dur: 1800, raf: 0 };
    let parts = null;
    let scale = 1, viewportHeight = 0;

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
      const greeting = G.i18n.greetingText(lang, cardData.greeting);
      setText(ct, greeting.title, lang);
      const cy = el("div", "cover-sub", coverText);
      setText(cy, greeting.subtitle, lang);
      if (cardData.to) {
        const cf = el("div", "cover-for", coverText);
        setText(cf, G.i18n.t(lang, "coverFor", { to: cardData.to }), lang);
      }

      // The note on the back wall holds the message.
      const marquee = el("div", "card-marquee", inside);
      marquee.setAttribute("aria-hidden", "true");
      const sign = G.marquee;
      Object.assign(marquee.style, { width: sign.width + "px", height: sign.height + "px", top: sign.top + "px" });
      const artwork = el("canvas", "", marquee);
      sign.paint(artwork, design.id, cardData);
      if (lang === "th" && document.fonts) {
        document.fonts.load('600 30px Mali', greeting.main).then(() => sign.paint(artwork, design.id, cardData));
      }
      sign.bulbs.forEach(([x, y], i) => {
        const bulb = el("i", "", marquee);
        Object.assign(bulb.style, { left: x + "px", top: y + "px", animationDelay: -(i % 8) * 0.18 + "s" });
      });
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
      scale = clamp(Math.min(r.width / 660, r.height / 800), 0.3, 1.5);
      viewportHeight = r.height;
      world.style.setProperty("--s", scale.toFixed(3));
    }

    function apply() {
      const p = state.p;
      const e = ease(p);
      const normalTilt = flatTilt(e);
      const tilt = normalTilt - pitchOffset(pose.pitch, normalTilt);
      // The light: foil and rainbow sheen slide as the card turns and opens, and drift slowly.
      const t = performance.now() / 1000;
      const yaw = -pose.yaw * Math.PI / 180;
      const sx = 50 + Math.sin(yaw) * 44 + (reduceMotion() ? 0 : Math.sin(t * 0.45) * 22) + e * 18;
      host.style.setProperty("--sx", sx.toFixed(2));
      const overhead = Math.max(0, pose.pitch);
      const y = -20 + 150 * e * (1 - overhead) - 56 * overhead;
      world.style.transform = `translateY(calc(var(--s) * ${y.toFixed(1)}px)) scale(var(--s)) rotateX(${tilt.toFixed(2)}deg)`;
      card.style.transform = `rotateZ(${(-pose.yaw).toFixed(2)}deg)`;
      if (!parts) return;
      const a = -180 + 90 * e;
      parts.back.style.transform = `translateZ(1.5px) rotateX(${a.toFixed(2)}deg)`;
      // Blended faces can ignore backface-visibility. Test the turned normal
      // against the eye at the viewport's CSS perspective origin instead.
      const ax = a * Math.PI / 180, tx = tilt * Math.PI / 180;
      const sin = Math.sin(ax), cos = Math.cos(ax), turned = sin * Math.cos(yaw);
      const ny = -turned * Math.cos(tx) - cos * Math.sin(tx);
      const nz = cos * Math.cos(tx) - turned * Math.sin(tx);
      const eyeY = -0.22 * viewportHeight - y * scale;
      const insideShows = ny * eyeY + nz * 1400 > scale * (H / 2 * sin + 1.5 * cos);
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

    const unbind = bindCardControls(host, host, pose, () => flatTilt(ease(state.p)), () => go(state.to === 1 ? 0 : 1), opt.interactive);

    const ro = new ResizeObserver(() => layout());
    ro.observe(host);
    layout();
    state.raf = requestAnimationFrame(frame);

    return {
      setCard(data) { build(data); },
      open() { go(1); },
      close() { go(0); },
      toggle() { go(state.to === 1 ? 0 : 1); },
      isOpen() { return state.to === 1; },
      resetView() { pose.yaw = pose.pitch = 0; },
      jump(p) { state.p = state.from = state.to = p; state.t0 = 0; apply(); },
      refit,
      destroy() { unbind(); cancelAnimationFrame(state.raf); ro.disconnect(); if (snow) snow.stop(); host.textContent = ""; },
    };
  }

  /* Real 3D when the browser can do WebGL; the flat CSS card otherwise. */
  function create(host, options) {
    if (G.scene3d && G.scene3d.supported()) {
      try { return G.scene3d.create(host, options); } catch (e) { console.error(e); }
    }
    return createFlat(host, options);
  }

  G.scene = { create, createFlat, bindCardControls, pitchOffset, setText, formatWritten };
})(window.Greeting = window.Greeting || {});
