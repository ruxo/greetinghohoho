/* The card maker: pick a design, write, save, get a link. */
(function (G) {
  "use strict";
  const { t } = G.i18n;
  const $ = (id) => document.getElementById(id);
  const DEMO = !!window.GREETING_DEMO; // the static preview has no server
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (_) { return ""; } })();

  let ui = G.i18n.uiLang();
  const state = {
    design: "forest",
    lang: ui,
    photoBlob: null,      // the card's photo (already resized)
    photoURL: "",         // object URL for photoBlob
    maxPhoto: 20 << 20,
  };

  // ---------- preview ----------
  const toggleBtn = $("toggle");
  const scene = G.scene.create($("stage"), {
    compact: true,
    onToggle(open) { toggleBtn.dataset.i18n = open ? "closePreview" : "openPreview"; toggleBtn.textContent = t(ui, toggleBtn.dataset.i18n); },
  });
  toggleBtn.addEventListener("click", () => scene.toggle());
  $("reset-view").addEventListener("click", () => scene.resetView());
  const greetingField = $("card-greeting");
  greetingField.addEventListener("change", () => { suggestYear(); refreshPreview(true); });
  const chosenGreeting = () => greetingField.querySelector(":checked").value;

  // ---------- year ----------
  const yearField = $("year");
  const isYear = (s) => /^(\d{4})?$/.test(s);
  /* The year this greeting is for. New Year and Songkran cards made late in the year are for the next one. */
  function yearFor(greeting) {
    const now = new Date();
    const next = now.getMonth() >= 9 && (greeting === "new-year" || greeting === "songkran");
    return String(now.getFullYear() + (next ? 1 : 0));
  }
  let suggested = yearFor(chosenGreeting());
  yearField.value = suggested;
  /* Follow the greeting until the writer types a year or clears it. */
  function suggestYear() {
    const mine = yearField.value === suggested;
    suggested = yearFor(chosenGreeting());
    if (mine) yearField.value = suggested;
  }
  yearField.addEventListener("input", () => { clearErr("year"); refreshPreview(false); });

  function draft() {
    return {
      design: state.design,
      lang: state.lang,
      greeting: chosenGreeting(),
      year: yearField.value.trim(),
      to: $("to").value.trim(),
      message: $("message").value.trim(),
      from: $("from").value.trim(),
      photoUrl: state.photoURL || "",
      writtenAt: new Date().toISOString(),
      timeZone: zone,
    };
  }
  function previewCard() {
    const d = draft();
    if (!d.message) d.message = t(d.lang, "messageHint") + "…";
    if (!d.from) d.from = t(d.lang, "fromHint");
    if (!isYear(d.year)) d.year = ""; // half typed
    return d;
  }
  let timer = 0;
  function refreshPreview(openIt) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      scene.setCard(previewCard());
      if (openIt && !scene.isOpen()) scene.open();
    }, 220);
  }

  // ---------- design picker ----------
  const picks = $("designs");
  G.designs.ids.forEach((id) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "design-pick";
    b.setAttribute("role", "radio");
    b.dataset.value = id;
    const thumb = document.createElement("span");
    thumb.className = "thumb";
    const design = G.designs.make(id);
    thumb.innerHTML = design.thumbnail || design.backdrop;
    const name = document.createElement("span");
    name.className = "name";
    name.dataset.i18n = "d_" + id;
    b.append(thumb, name);
    b.addEventListener("click", () => { state.design = id; syncChoices(); refreshPreview(false); });
    picks.appendChild(b);
  });
  $("card-lang").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    state.lang = b.dataset.value; syncChoices(); refreshPreview(false);
  }));
  function syncChoices() {
    picks.querySelectorAll(".design-pick").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === state.design)));
    $("card-lang").querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === state.lang)));
  }

  // ---------- text fields ----------
  function count() { $("count").textContent = [...$("message").value].length || ""; }
  ["to", "from"].forEach((id) => $(id).addEventListener("input", () => { clearErr(id); refreshPreview(false); }));
  $("message").addEventListener("input", () => { clearErr("message"); count(); refreshPreview(true); });

  // ---------- photo ----------
  $("photo").addEventListener("change", (ev) => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (f) addPhoto(f);
  });
  // Text copied from Word or Excel also carries a picture of itself, so a paste that has text stays a text paste.
  $("message").addEventListener("paste", (ev) => {
    const f = [...ev.clipboardData.files].find((x) => x.type.startsWith("image/"));
    if (!f || ev.clipboardData.getData("text/plain")) return;
    ev.preventDefault();
    addPhoto(f);
  });
  let preparing = null; // the latest photo still being resized; resolves to false when that photo can't be used
  function addPhoto(file) {
    clearErr("photo");
    const mine = shrink(file, 1200, 0.85).then(
      (blob) => finish(blob, blob.size > state.maxPhoto ? "err_photo_too_big" : ""),
      () => finish(null, "err_photo_type"));
    preparing = mine;
    function finish(blob, err) {
      if (preparing !== mine) return true; // replaced or removed in the meantime
      preparing = null;
      if (err) { showErr("photo", err); return false; }
      setPhoto(blob);
      refreshPreview(true);
      return true;
    }
  }
  $("photo-remove").addEventListener("click", () => {
    setPhoto(null);
    refreshPreview(false);
  });
  /* Show this photo, or none, in place of the current one and any still being resized. */
  function setPhoto(blob) {
    preparing = null;
    clearErr("photo");
    if (state.photoURL) URL.revokeObjectURL(state.photoURL);
    state.photoBlob = blob;
    state.photoURL = blob ? URL.createObjectURL(blob) : "";
    $("photo-thumb").src = state.photoURL;
    $("photo-thumb").classList.toggle("hidden", !blob);
    $("photo-remove").classList.toggle("hidden", !blob);
  }
  /* Resize in the browser and save as JPEG. This also drops the photo's hidden
   * details (like where it was taken) before it leaves the device. */
  function shrink(file, max, quality) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", quality);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode")); };
      img.src = url;
    });
  }

  // ---------- errors ----------
  function showErr(field, key) { say($("err-" + field), key); }
  function clearErr(field) { say($("err-" + field), ""); }
  function status(key) { say($("status"), key); }
  /* Show the text for this key, or nothing. data-i18n makes a language switch translate it too. */
  function say(el, key) {
    if (!el) return;
    if (key) el.dataset.i18n = key; else delete el.dataset.i18n;
    el.textContent = key ? t(ui, key) : "";
  }
  const errKey = { card_too_big: "err_card_too_big", photo_too_big: "err_photo_too_big", photo_type: "err_photo_type" };

  // ---------- saving ----------
  $("form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    status("");
    const d = draft();
    let ok = true;
    if (!isYear(d.year)) { showErr("year", "err_year"); ok = false; }
    if (!d.message) { showErr("message", "err_required"); ok = false; }
    if (!d.from) { showErr("from", "err_required"); ok = false; }
    if (!ok) return;

    const btn = $("save");
    btn.disabled = true;
    btn.textContent = t(ui, "saving");
    try {
      let usable = true;
      while (preparing) usable = await preparing; // another photo may be added while waiting
      if (!usable) return;
      d.photoUrl = state.photoURL;
      if (DEMO) { status("demoSave"); showFriendView(d); return; }

      const fd = new FormData();
      for (const k of ["design", "lang", "greeting", "year", "to", "message", "from", "timeZone"]) fd.append(k, d[k]);
      if (state.photoBlob) fd.append("photo", state.photoBlob, "photo.jpg");
      const res = await G.api.call("/api/cards", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (body.fields) for (const f in body.fields) showErr(f, f === "year" ? "err_year" : "err_required");
        status(errKey[body.error] || "err_generic");
        return;
      }
      showResult(location.origin + "/c/" + body.card.id, body.card);
    } catch (_) {
      status("err_network");
    } finally {
      btn.disabled = false;
      btn.textContent = t(ui, "save");
    }
  });

  function showResult(url, card) {
    $("result").classList.remove("hidden");
    $("link").textContent = url;
    $("link").href = url;
    $("view").href = url;
    $("share").classList.toggle("hidden", !navigator.share);
    $("share").dataset.title = G.i18n.greetingText(card).title;
    $("result").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  $("copy").addEventListener("click", async () => {
    const url = $("link").textContent;
    try { await navigator.clipboard.writeText(url); } catch (_) {
      const r = document.createRange(); r.selectNodeContents($("link"));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand("copy");
    }
    $("copy").textContent = t(ui, "copied");
    setTimeout(() => { $("copy").textContent = t(ui, "copy"); }, 1800);
  });
  $("share").addEventListener("click", () => {
    const url = $("link").textContent;
    navigator.share({ title: $("share").dataset.title, url }).catch(() => {});
  });
  $("another").addEventListener("click", () => reset());

  function reset() {
    setPhoto(null);
    $("to").value = ""; $("message").value = ""; // the sender's name stays
    $("result").classList.add("hidden");
    $("save").textContent = t(ui, "save");
    status(""); count();
    scene.close();
    refreshPreview(false);
    $("form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* Preview only: show the card the way a friend sees it, without a server. */
  function showFriendView(card) {
    const page = document.createElement("div");
    page.className = "view-page demo-view";
    page.innerHTML = '<div class="stage-host"></div><div class="hud top"><button type="button" class="btn">✕</button></div>' +
      '<div class="hud bottom"><div class="actions hidden"><button type="button" class="btn primary"></button></div></div>';
    document.body.appendChild(page);
    const actions = page.querySelector(".actions"), read = actions.querySelector("button");
    read.textContent = t(ui, "readMessage");
    const host = page.querySelector(".stage-host");
    host.style.cssText = "position:absolute;inset:0";
    const readMessage = () => G.letter.show(card, ui);
    const friend = G.scene.create(host, {
      onToggle(open) { actions.classList.toggle("hidden", !open); },
      onNote: readMessage,
    });
    friend.setCard(card);
    read.addEventListener("click", readMessage);
    page.querySelector(".hud.top button").addEventListener("click", () => { friend.destroy(); page.remove(); });
  }

  // ---------- language ----------
  document.querySelectorAll("[data-lang-btn]").forEach((b) => b.addEventListener("click", () => {
    const wasDefault = state.lang === ui && !$("message").value;
    ui = b.dataset.langBtn;
    if (wasDefault) state.lang = ui;
    G.i18n.setUILang(ui);
  }));
  document.addEventListener("greeting:lang", () => {
    toggleBtn.textContent = t(ui, toggleBtn.dataset.i18n);
    $("save").textContent = t(ui, "save");
    syncChoices(); refreshPreview(false);
  });

  // ---------- start ----------
  if (!DEMO) {
    G.api.call("/api/config").then((r) => r.json()).then((cfg) => { if (cfg.maxPhotoBytes) state.maxPhoto = cfg.maxPhotoBytes; }).catch(() => {});
  }
  syncChoices();
  G.i18n.applyUI(ui);
  scene.setCard(previewCard());
})(window.Greeting = window.Greeting || {});
