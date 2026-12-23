/* A flat, easy-to-read copy of the message, shown over the scene. */
(function (G) {
  "use strict";
  function show(card, uiLang) {
    const lang = card.lang === "th" ? "th" : "en";
    const wrap = document.createElement("div");
    wrap.className = "letter-wrap";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    const letter = document.createElement("div");
    letter.className = "letter";
    letter.lang = lang;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "close";
    close.textContent = G.i18n.t(uiLang || lang, "closeLetter");
    letter.appendChild(close);
    if (card.photoUrl) {
      const img = document.createElement("img");
      img.src = card.photoUrl;
      img.alt = "";
      letter.appendChild(img);
    }
    const p = (cls, text) => { const e = document.createElement("p"); e.className = cls; G.scene.setText(e, text, lang); letter.appendChild(e); };
    if (card.to) p("dear", G.i18n.t(lang, "dear", { to: card.to }));
    p("msg", card.message || "");
    if (card.from) p("sign", G.i18n.t(lang, "signed", { from: card.from }));
    const when = G.scene.formatWritten(card);
    if (when) p("date", when);
    wrap.appendChild(letter);
    document.body.appendChild(wrap);
    const done = () => { wrap.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") done(); };
    close.addEventListener("click", done);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); });
    document.addEventListener("keydown", onKey);
    close.focus();
  }
  G.letter = { show };
})(window.Greeting = window.Greeting || {});
