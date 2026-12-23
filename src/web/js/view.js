/* The page a friend opens: just the card on the table. */
(function (G) {
  "use strict";
  const card = JSON.parse(document.getElementById("card-data").textContent);
  let lang = (function () {
    try { const s = localStorage.getItem("greeting.ui"); if (s === "en" || s === "th") return s; } catch (_) { /* ignore */ }
    return card.lang === "th" ? "th" : "en";
  })();
  const hint = document.getElementById("hint");
  const actions = document.getElementById("actions");

  const scene = G.scene.create(document.getElementById("stage"), {
    onToggle(open) {
      hint.dataset.i18n = open ? "tapToClose" : "tapToOpen";
      hint.textContent = G.i18n.t(lang, hint.dataset.i18n);
      actions.classList.toggle("hidden", !open);
      if (open) setTimeout(() => hint.classList.add("hidden"), 2600); else hint.classList.remove("hidden");
    },
  });
  scene.setCard(card);
  G.i18n.applyUI(lang);

  document.querySelectorAll("[data-lang-btn]").forEach((b) => b.addEventListener("click", () => {
    lang = b.dataset.langBtn;
    G.i18n.setUILang(lang);
  }));
  document.getElementById("read").addEventListener("click", () => G.letter.show(card, lang));
})(window.Greeting = window.Greeting || {});
