/* Online reader: progressive enhancements only. Every page reads and navigates
   without this script. Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
(function () {
  "use strict";
  var doc = document;

  /* Close the contents menu with Escape and when focus leaves it. */
  doc.querySelectorAll(".units details").forEach(function (d) {
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && d.open) { d.open = false; d.querySelector("summary").focus(); }
    });
    d.addEventListener("focusout", function (e) {
      if (d.open && !d.contains(e.relatedTarget) && e.relatedTarget) d.open = false;
    });
  });

  /* Desktop side navigation (shown by reader.css from 1200 px): collapse to a rail,
     remembered across pages; without storage it simply starts expanded. */
  var KEY = "defla-sidenav", root = doc.documentElement;
  var side = doc.getElementById("sidenav");
  var body = side && side.querySelector(".sn-body");
  var btn = side && side.querySelector(".sn-toggle");
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setCollapsed(c, save) {
    root.classList.toggle("sn-collapsed", c);
    if (btn) {
      btn.setAttribute("aria-expanded", c ? "false" : "true");
      btn.querySelector(".sn-tlabel").textContent = c ? "Show" : "Hide";
      btn.title = c ? "Show navigation" : "Hide navigation";
    }
    if (save) { try { localStorage.setItem(KEY, c ? "collapsed" : "expanded"); } catch (e) { /* not kept */ } }
  }
  /* Keep a link visible inside the side navigation's own scroll box (never scrolls the page). */
  function reveal(el, minimal) {
    if (!body || !el || !body.clientHeight) return;
    var top = el.offsetTop - body.offsetTop, h = el.offsetHeight, view = body.clientHeight;
    if (top >= body.scrollTop && top + h <= body.scrollTop + view) return;
    /* minimal: the least scroll that shows the whole element (its top first);
       otherwise bring the link to the middle of the box. */
    body.scrollTop = Math.max(0, minimal ? Math.min(top - 8, top + h - view + 8) : top - view / 2);
  }
  if (side && btn) {
    setCollapsed(stored() === "collapsed", false);
    btn.hidden = false;
    btn.addEventListener("click", function () {
      setCollapsed(!root.classList.contains("sn-collapsed"), true);
    });
    reveal(side.querySelector(".sn-cur"), true);
  }

  /* Colour theme (auto follows the system) and zoom, kept across pages like the toggle.
     The head script applies both before first paint; this owns the controls. */
  var TKEY = "defla-theme", ZKEY = "defla-zoom";
  var THEMES = ["auto", "light", "sepia", "dark"], NAMES = { auto: "Auto", light: "Light", sepia: "Sepia", dark: "Dark" };
  var ZOOMS = [80, 90, 100, 110, 125, 150, 175];
  var dark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* not kept */ } }
  var theme = THEMES.indexOf(get(TKEY)) >= 0 ? get(TKEY) : "sepia";   /* no stored choice: sepia, the default (author 2026-12-23) */
  var zoom = ZOOMS.indexOf(+get(ZKEY)) >= 0 ? +get(ZKEY) : 100;
  var tools = side && side.querySelector(".sn-tools");
  function applyTheme() {
    root.setAttribute("data-theme", theme !== "auto" ? theme : (dark && dark.matches ? "dark" : "light"));
    if (!tools) return;
    tools.querySelectorAll("[data-theme-set]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-theme-set") === theme ? "true" : "false");
    });
    var cyc = tools.querySelector(".sn-theme-cycle");
    cyc.title = "Colour theme: " + NAMES[theme] + " (change)";
    cyc.setAttribute("aria-label", cyc.title);
  }
  function applyZoom() {
    if (zoom === 100) root.style.removeProperty("--zoom"); else root.style.setProperty("--zoom", zoom / 100);
    if (!tools) return;
    var v = tools.querySelector(".sn-zoom-val");
    v.textContent = zoom + "%";
    v.setAttribute("aria-label", "Reset zoom (" + zoom + "%)");
    tools.querySelector("[data-zoom='-1']").disabled = zoom === ZOOMS[0];
    tools.querySelector("[data-zoom='1']").disabled = zoom === ZOOMS[ZOOMS.length - 1];
  }
  applyTheme();
  applyZoom();
  if (dark && dark.addEventListener) dark.addEventListener("change", function () { if (theme === "auto") applyTheme(); });
  if (tools) {
    /* CSS zoom is needed for the zoom buttons; without it only the themes are offered. */
    if (!(window.CSS && CSS.supports && CSS.supports("zoom", "1.1"))) tools.querySelector(".sn-zoom").hidden = true;
    tools.hidden = false;
    tools.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b || b.disabled) return;
      if (b.hasAttribute("data-theme-set")) theme = b.getAttribute("data-theme-set");
      else if (b.classList.contains("sn-theme-cycle")) theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
      else if (b.hasAttribute("data-zoom")) {
        var step = +b.getAttribute("data-zoom"), i = ZOOMS.indexOf(zoom);
        zoom = step === 0 ? 100 : ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + step))];
        put(ZKEY, String(zoom));
        applyZoom();
        return;
      } else return;
      put(TKEY, theme);
      applyTheme();
    });
  }
  /* Back to top: the plain #top link works alone; this also returns keyboard focus. */
  var topLink = side && side.querySelector(".sn-top");
  if (topLink) topLink.addEventListener("click", function (e) {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    var first = doc.querySelector(".bar .brand");
    if (first) first.focus({ preventScroll: true });
  });

  /* Highlight the section being read: the last section whose top has passed 30 % of the
     window. Marks the side navigation and the "In this chapter" list alike. */
  var navs = doc.querySelectorAll(".toc, .sidenav .sn-secs");
  if (navs.length && "IntersectionObserver" in window) {
    var targets = [], links = {};
    navs.forEach(function (n) {
      n.querySelectorAll("a[href^='#']").forEach(function (a) {
        var id = decodeURIComponent(a.hash.slice(1));
        (links[id] = links[id] || []).push(a);
      });
    });
    Object.keys(links).forEach(function (id) {
      var el = doc.getElementById(id);
      if (el) targets.push({ id: id, el: el });
    });
    var current = null;
    var update = function () {
      var line = window.innerHeight * 0.3, found = null, one = window.ReaderSections;
      /* One section at a time (sections.js): the section shown; otherwise the last one above the line. */
      if (one && one.active()) found = links[one.current()] ? one.current() : null;
      else targets.forEach(function (t) { if (t.el.getBoundingClientRect().top <= line) found = t.id; });
      if (found === current) return;
      if (current) links[current].forEach(function (a) { a.removeAttribute("aria-current"); });
      current = found;
      if (current) {
        links[current].forEach(function (a) { a.setAttribute("aria-current", "location"); });
        if (!root.classList.contains("sn-collapsed")) {
          reveal(links[current].filter(function (a) { return side && side.contains(a); })[0], false);
        }
      }
    };
    var obs = new IntersectionObserver(update, { rootMargin: "0px 0px -70% 0px" });
    targets.forEach(function (t) { obs.observe(t.el); });
    doc.addEventListener("reader:part", update);
    update();
  }

  /* Interactive figures, if this page has any. */
  if (window.ReaderTeaching) window.ReaderTeaching.init(doc);
  if (window.ReaderWidgets) window.ReaderWidgets.init(doc);
})();
