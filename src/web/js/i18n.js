/* Words shown on the site, in English and Thai. */
(function (G) {
  "use strict";
  const T = {
    en: {
      title: "Make a holiday card",
      subtitle: "Pick a design, write a few lines, and send your friend their own link.",
      design: "Design",
      banner: "Banner",
      d_forest: "Snowy forest",
      d_gingerbread: "Gingerbread lane",
      d_tuktuk: "Tuk-tuk Christmas",
      d_temple: "Temple at sunset",
      d_riverfront: "Chao Phraya at dusk",
      d_lanna: "Lanna temple at dusk",
      d_chiangmai: "Chiang Mai",
      "d_chiangmai-real": "Chiang Mai (realistic)",
      "d_mountain-road": "Road trip",
      d_ayutthaya: "Ayutthaya",
      cardLang: "Card language",
      to: "To",
      toHint: "Your friend's name (optional)",
      message: "Message",
      messageHint: "Write your wishes here",
      pasteHint: "Tip: paste an image here (Ctrl+V or ⌘V) to add it as the photo.",
      from: "From",
      fromHint: "Your name",
      photo: "Photo",
      photoAdd: "Add a photo (optional)",
      photoRemove: "Remove photo",
      save: "Get the link",
      saving: "Saving…",
      openPreview: "Open the card",
      closePreview: "Close the card",
      resetView: "Reset view",
      linkReady: "Your card is ready. Send this link to your friend:",
      copy: "Copy link",
      copied: "Copied",
      share: "Share",
      view: "View card",
      another: "Make another card",
      err_required: "Please fill this in.",
      err_card_too_big: "This card is too big. Please shorten the message or use a smaller photo.",
      err_photo_too_big: "The photo is too big.",
      err_photo_type: "Please use a JPEG, PNG or WebP photo.",
      err_network: "Couldn't reach the server. Please try again.",
      err_generic: "Something went wrong. Please try again.",
      demoSave: "This is a preview. Saving works on the real site.",
      // card
      coverTitle: "Merry Christmas",
      marqueeLead: "Merry",
      marqueeTitle: "Christmas",
      coverYear: "& a happy new year",
      newYearTitle: "Happy New Year",
      newYearWish: "May the year ahead bring you joy",
      newYearLead: "Happy",
      newYearMain: "New Year",
      coverFor: "For {to}",
      dear: "Dear {to},",
      signed: "From {from}",
      readMessage: "Read the message",
      closeLetter: "Close",
      makeYourOwn: "Make your own card",
    },
    th: {
      title: "ทำการ์ดส่งความสุข",
      subtitle: "เลือกลาย เขียนคำอวยพร แล้วส่งลิงก์การ์ดให้เพื่อนแต่ละคน",
      design: "ลายการ์ด",
      banner: "ข้อความบนป้ายไฟ",
      d_forest: "ป่าหิมะ",
      d_gingerbread: "ซอยขนมปังขิง",
      d_tuktuk: "ตุ๊กตุ๊กคริสต์มาส",
      d_temple: "วัดยามอัสดง",
      d_riverfront: "เจ้าพระยายามค่ำ",
      d_lanna: "วัดล้านนายามสนธยา",
      d_chiangmai: "เชียงใหม่",
      "d_chiangmai-real": "เชียงใหม่ (สมจริง)",
      "d_mountain-road": "โรดทริป",
      d_ayutthaya: "อยุธยา",
      cardLang: "ภาษาบนการ์ด",
      to: "ถึง",
      toHint: "ชื่อเพื่อน (ไม่ใส่ก็ได้)",
      message: "ข้อความ",
      messageHint: "เขียนคำอวยพรตรงนี้",
      pasteHint: "วางรูปในช่องนี้ (Ctrl+V หรือ ⌘V) เพื่อใส่เป็นรูปบนการ์ด",
      from: "จาก",
      fromHint: "ชื่อของคุณ",
      photo: "รูปภาพ",
      photoAdd: "ใส่รูป (ไม่ใส่ก็ได้)",
      photoRemove: "เอารูปออก",
      save: "รับลิงก์",
      saving: "กำลังบันทึก…",
      openPreview: "เปิดการ์ด",
      closePreview: "ปิดการ์ด",
      resetView: "กลับมุมเดิม",
      linkReady: "การ์ดพร้อมแล้ว ส่งลิงก์นี้ให้เพื่อนได้เลย",
      copy: "คัดลอกลิงก์",
      copied: "คัดลอกแล้ว",
      share: "แชร์",
      view: "ดูการ์ด",
      another: "ทำการ์ดใบใหม่",
      err_required: "กรุณากรอกช่องนี้",
      err_card_too_big: "การ์ดใบนี้ใหญ่เกินไป ลองย่อข้อความหรือใช้รูปที่เล็กลง",
      err_photo_too_big: "รูปใหญ่เกินไป",
      err_photo_type: "ใช้รูป JPEG, PNG หรือ WebP นะ",
      err_network: "ติดต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง",
      err_generic: "มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง",
      demoSave: "นี่คือตัวอย่าง การบันทึกใช้ได้บนเว็บจริง",
      coverTitle: "สุขสันต์วันคริสต์มาส",
      marqueeLead: "สุขสันต์วัน",
      marqueeTitle: "คริสต์มาส",
      coverYear: "และสวัสดีปีใหม่",
      newYearTitle: "สวัสดีปีใหม่",
      newYearWish: "ขอให้เป็นปีที่ดี",
      newYearLead: "สวัสดี",
      newYearMain: "ปีใหม่",
      coverFor: "ถึง {to}",
      dear: "ถึง {to}",
      signed: "จาก {from}",
      readMessage: "อ่านข้อความ",
      closeLetter: "ปิด",
      makeYourOwn: "ทำการ์ดของคุณเอง",
    },
  };

  function t(lang, key, vars) {
    let s = (T[lang] && T[lang][key]) || T.en[key] || key;
    if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }

  function greetingText(lang, greeting) {
    const newYear = greeting === "new-year";
    return {
      title: t(lang, newYear ? "newYearTitle" : "coverTitle"),
      subtitle: t(lang, newYear ? "newYearWish" : "coverYear"),
      lead: t(lang, newYear ? "newYearLead" : "marqueeLead"),
      main: t(lang, newYear ? "newYearMain" : "marqueeTitle"),
    };
  }

  function uiLang() {
    try {
      const saved = localStorage.getItem("greeting.ui");
      if (saved === "en" || saved === "th") return saved;
    } catch (_) { /* storage blocked */ }
    return (navigator.language || "").toLowerCase().startsWith("th") ? "th" : "en";
  }

  function setUILang(lang) {
    try { localStorage.setItem("greeting.ui", lang); } catch (_) { /* ignore */ }
    applyUI(lang);
  }

  /* Fill every [data-i18n] text and [data-i18n-ph] placeholder on the page. */
  function applyUI(lang) {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(lang, el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(lang, el.dataset.i18nPh); });
    document.querySelectorAll("[data-lang-btn]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.langBtn === lang));
    });
    document.dispatchEvent(new CustomEvent("greeting:lang", { detail: lang }));
  }

  G.i18n = { T, t, greetingText, uiLang, setUILang, applyUI };
})(window.Greeting = window.Greeting || {});
