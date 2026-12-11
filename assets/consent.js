"use strict";
(function () {
  const GA_ID = "GTM-THR53KJL";   // <- hier die GA4-Mess-ID eintragen
  const KEY = "dbc-consent";      // gespeicherte Entscheidung: yes / no
  const DE = document.documentElement.lang === "de";
  const TXT = DE ? {
    msg: "Darf diese Seite Google Analytics nutzen, um Besuche zu " +
         "zählen? Dabei werden Cookies gesetzt.",
    more: "Mehr dazu", url: "datenschutz.html", yes: "Ja", no: "Nein",
    label: "Cookie-Einwilligung"
  } : {
    msg: "May this site use Google Analytics to count visits? " +
         "This sets cookies.",
    more: "Details", url: "privacy.html", yes: "Yes", no: "No",
    label: "Cookie consent"
  };

  // lokal (Doppelklick) brauchen Ordner-Links ein index.html
  if (location.protocol === "file:") {
    document.querySelectorAll("a[href$='/']").forEach(a => {
      a.setAttribute("href", a.getAttribute("href") + "index.html");
    });
  }

  const configured = GA_ID.indexOf("XXXX") === -1;
  function getChoice() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function setChoice(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* ignorieren */ }
  }

  /* ---------- Standard-gtag.js, nur nach Einwilligung ---------- */
  let loaded = false;
  function loadAnalytics() {
    if (loaded || !configured) return;
    loaded = true;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", GA_ID);
  }

  function deleteGaCookies() {
    const host = location.hostname.replace(/^www\./, "");
    document.cookie.split(";").forEach(c => {
      const name = c.split("=")[0].trim();
      if (name.indexOf("_ga") !== 0) return;
      const end = "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
      document.cookie = name + end;
      document.cookie = name + end + "; domain=" + host;
      document.cookie = name + end + "; domain=." + host;
    });
  }

  /* ---------- Banner ---------- */
  function showBanner() {
    if (document.getElementById("consent")) return;
    const box = document.createElement("div");
    box.id = "consent";
    box.className = "consent";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", TXT.label);
    box.innerHTML =
      "<p>" + TXT.msg + " <a href='" + TXT.url + "'>" + TXT.more +
      "</a></p><div class='consent-btns'>" +
      "<button type='button' class='no'>" + TXT.no + "</button>" +
      "<button type='button' class='yes'>" + TXT.yes + "</button></div>";
    document.body.appendChild(box);
    box.querySelector(".yes").addEventListener("click", () => {
      setChoice("yes"); box.remove(); loadAnalytics();
    });
    box.querySelector(".no").addEventListener("click", () => {
      const before = getChoice();
      setChoice("no"); box.remove();
      if (before === "yes") {          // Widerruf: Cookies löschen
        deleteGaCookies();
        location.reload();
      }
    });
  }

  // Link "Cookie-Einstellungen" im Footer öffnet den Banner erneut
  document.querySelectorAll("[data-consent-open]").forEach(btn => {
    if (!configured) { btn.hidden = true; return; }
    btn.addEventListener("click", showBanner);
  });

  if (!configured) return;
  const choice = getChoice();
  if (choice === "yes") loadAnalytics();
  else if (choice !== "no") showBanner();
})();