// Peak Ridge Roofing — language switcher / translation engine
// Expects window.translations = { en: { common: {...}, <page>: {...} }, fr: { ... } }
// populated by translations.common.js + translations.<page>.js (loaded before this file).

(function () {
  var STORAGE_KEY = "pr_lang";
  var ATTR_TARGETS = ["alt", "content", "aria-label", "title", "placeholder"];

  function getValue(dict, path) {
    return path.split(".").reduce(function (obj, key) {
      return obj && obj[key] !== undefined ? obj[key] : undefined;
    }, dict);
  }

  function applyTranslations(lang) {
    var dict = (window.translations && window.translations[lang]) || {};

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var val = getValue(dict, el.getAttribute("data-i18n"));
      if (val !== undefined) el.textContent = val;
    });

    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      var val = getValue(dict, el.getAttribute("data-i18n-html"));
      if (val !== undefined) el.innerHTML = val;
    });

    ATTR_TARGETS.forEach(function (attr) {
      document.querySelectorAll("[data-i18n-attr-" + attr + "]").forEach(function (el) {
        var val = getValue(dict, el.getAttribute("data-i18n-attr-" + attr));
        if (val !== undefined) el.setAttribute(attr, val);
      });
    });

    document.documentElement.lang = lang;
  }

  function setLang(lang) {
    localStorage.setItem(STORAGE_KEY, lang);
    applyTranslations(lang);
    document.querySelectorAll(".lang-switch__btn").forEach(function (btn) {
      var active = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  var savedLang = localStorage.getItem(STORAGE_KEY) || "en";
  setLang(savedLang);

  document.querySelectorAll(".lang-switch__btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setLang(btn.getAttribute("data-lang"));
    });
  });
})();
