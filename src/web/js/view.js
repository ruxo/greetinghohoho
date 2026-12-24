/* The page a friend opens: just the card on the table. */
(function (G) {
  "use strict";
  const card = JSON.parse(document.getElementById("card-data").textContent);
  let lang = (function () {
    try { const s = localStorage.getItem("greeting.ui"); if (s === "en" || s === "th") return s; } catch (_) { /* ignore */ }
    return card.lang === "th" ? "th" : "en";
  })();
  const actions = document.getElementById("actions");

  // The message shows by itself the first time the card opens, a moment later so the pop-up is seen first.
  let messageSeen = false, showTimer = 0;
  const scene = G.scene.create(document.getElementById("stage"), {
    onToggle(open) { actions.classList.toggle("hidden", !open); clearTimeout(showTimer); },
    onOpened() { if (!messageSeen) showTimer = setTimeout(readMessage, 300); },
    onNote: readMessage,
  });
  function readMessage() {
    messageSeen = true;
    clearTimeout(showTimer);
    G.letter.show(card, lang);
  }
  scene.setCard(card);
  document.getElementById("reset-view").addEventListener("click", () => scene.resetView());
  G.i18n.applyUI(lang);

  document.querySelectorAll("[data-lang-btn]").forEach((b) => b.addEventListener("click", () => {
    lang = b.dataset.langBtn;
    G.i18n.setUILang(lang);
  }));
  document.getElementById("read").addEventListener("click", readMessage);
})(window.Greeting = window.Greeting || {});
