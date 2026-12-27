/* Online reader: one section at a time. The page holds the whole chapter, as before; this shows one of its
   sections, moves between them and keeps every address (#sec:..., #fig:...) working. Without this script, or with
   "Whole chapter" chosen, the page is the full chapter.
   Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement, KEY = "defla-view";
  var bar = doc.querySelector(".secbar"), pager = doc.querySelector(".secpager"), main = doc.getElementById("content");
  var unit = main && main.querySelector(":scope > section[id]:not(.footnotes)");
  if (!bar || !pager || !unit) { root.classList.remove("sv", "sv-wait"); return; }

  var notes = main.querySelector(":scope > .footnotes");
  var unitPager = doc.querySelector(".pager:not(.secpager)");
  var baseTitle = doc.title, findable = "onbeforematch" in doc.body;
  /* Part 0 is the opening (all that stands before the first section); the others are the sections. */
  var parts = [{ el: null, id: unit.id, num: "", title: bar.getAttribute("data-opening") }];
  Array.prototype.forEach.call(unit.children, function (s) {
    if (s.tagName !== "SECTION" || !s.id) return;
    var a = Array.prototype.filter.call(doc.querySelectorAll(".toc a"), function (x) { return x.getAttribute("href") === "#" + s.id; })[0];
    var n = a && a.querySelector(".num"), num = n ? n.textContent.trim() : "";
    var title = a ? a.textContent.trim() : (s.querySelector("h2") || s).textContent.trim();
    if (num && title.indexOf(num) === 0) title = title.slice(num.length).trim();
    parts.push({ el: s, id: s.id, num: num, title: title });
  });
  var current = 0, on = root.classList.contains("sv");

  function idOf(hash) { try { return decodeURIComponent(hash.slice(1)); } catch (e) { return hash.slice(1); } }
  function partOf(el) {
    for (var i = 1; i < parts.length; i++) if (parts[i].el.contains(el)) return i;
    return unit.contains(el) ? 0 : -1;      /* -1: outside the text (top of page, notes) */
  }
  function link(cls, rel, href, label, text) {
    var a = doc.createElement("a"), s = doc.createElement("span");
    a.className = cls; a.rel = rel; a.href = href; s.textContent = label;
    a.appendChild(s); a.appendChild(doc.createTextNode(text));
    return a;
  }
  function name(p) { return (p.num ? p.num + " " : "") + p.title; }

  function render() {
    parts.forEach(function (p, i) {
      if (!p.el) return;
      if (!on || i === current) p.el.removeAttribute("hidden");
      else p.el.setAttribute("hidden", findable ? "until-found" : "");   /* the browser's own Find still reaches it */
    });
    root.classList.toggle("sv", on);
    root.classList.toggle("sv-in", on && current > 0);
    root.classList.remove("sv-wait");
    bar.querySelectorAll("[data-view]").forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-view") === "section") === on ? "true" : "false");
    });
    bar.querySelector(".sb-where").textContent = on ? "Page " + (current + 1) + " of " + parts.length : "";
    if (notes) {
      /* Notes: only those the shown part refers to. */
      var any = false, scope = parts[current].el;
      notes.querySelectorAll("li[id]").forEach(function (li) {
        var ref = Array.prototype.filter.call(doc.querySelectorAll("a.footnote-ref"), function (a) { return a.getAttribute("href") === "#" + li.id; })[0];
        var show = !on || (ref && (scope ? scope.contains(ref) : partOf(ref) === 0));
        li.hidden = !show;
        any = any || show;
      });
      notes.hidden = !any;
    }
    pager.textContent = "";
    if (on) {
      var prev = parts[current - 1], next = parts[current + 1];
      var up = unitPager && unitPager.querySelector(".prev"), un = unitPager && unitPager.querySelector(".next");
      if (prev) pager.appendChild(link("prev", "prev", "#" + prev.id, "Previous", name(prev)));
      else if (up) pager.appendChild(up.cloneNode(true));
      if (next) pager.appendChild(link("next", "next", "#" + next.id, "Next", name(next)));
      else if (un) pager.appendChild(un.cloneNode(true));
    }
    doc.title = on && current ? name(parts[current]) + " | " + baseTitle : baseTitle;
    doc.dispatchEvent(new CustomEvent("reader:part"));
  }

  function toBar() { window.scrollTo({ top: Math.max(0, bar.getBoundingClientRect().top + window.scrollY - 8), behavior: "instant" }); }
  function save() { if (on) history.replaceState({ y: window.scrollY }, ""); }
  /* Show the part that holds el; y: a position to return to (Back, reload). */
  function show(el, y, focus) {
    var i = el ? partOf(el) : 0;
    if (i >= 0 && i !== current) { current = i; render(); }
    if (typeof y === "number") window.scrollTo({ top: y, behavior: "instant" });
    else if (!el) window.scrollTo({ top: 0, behavior: "instant" });
    else if (el === parts[current].el || el === unit) { if (current) toBar(); else window.scrollTo({ top: 0, behavior: "instant" }); }
    else el.scrollIntoView({ block: "start", behavior: "instant" });
    if (focus) {
      var h = parts[current].el ? parts[current].el.querySelector("h2") : doc.querySelector(".hero h1");
      if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
  }
  function open(i) {
    save();
    history.pushState(null, "", i ? "#" + parts[i].id : location.pathname + location.search);
    show(i ? parts[i].el : null, undefined, true);
  }

  doc.addEventListener("click", function (e) {
    if (!on || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest("a[href]");
    if (!a || a.target || a.origin !== location.origin || a.pathname !== location.pathname) return;
    var el = a.hash.length > 1 ? doc.getElementById(idOf(a.hash)) : null;
    if (a.hash.length > 1 && (!el || partOf(el) < 0)) return;
    var i = el ? partOf(el) : 0;
    var toc = a.closest(".toc details");
    if (toc) toc.open = false;
    save();
    if (i === current && el && el !== parts[i].el && el !== unit) return;   /* same part: the browser's own jump */
    e.preventDefault();
    history.pushState(null, "", i || (el && el !== unit) ? a.hash : location.pathname + location.search);
    show(el, undefined, i >= 0);
  });
  window.addEventListener("popstate", function (e) {
    if (!on) return;
    var el = location.hash.length > 1 ? doc.getElementById(idOf(location.hash)) : null;
    if (el && partOf(el) < 0) return;
    show(el, e.state && e.state.y, false);
  });
  window.addEventListener("pagehide", save);
  parts.forEach(function (p, i) {
    if (p.el) p.el.addEventListener("beforematch", function () {   /* Find in page reached a hidden section */
      if (!on || i === current) return;
      current = i;
      render();
      history.replaceState(null, "", "#" + p.id);
    });
  });
  doc.addEventListener("keydown", function (e) {
    if (!on || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.target.closest("input, select, textarea, button, summary, dialog, pre, [role], .table-wrap, .lesson, .widget, .lip-strip")) return;
    var i = current + (e.key === "ArrowRight" ? 1 : -1);
    if (i < 0 || i >= parts.length) return;
    e.preventDefault();
    open(i);
  });
  bar.addEventListener("click", function (e) {
    var b = e.target.closest("[data-view]");
    if (!b || (b.getAttribute("data-view") === "section") === on) return;
    on = !on;
    try { localStorage.setItem(KEY, on ? "section" : "chapter"); } catch (err) { /* not kept */ }
    history.scrollRestoration = on ? "manual" : "auto";
    if (on) {   /* the section now at the top third of the window */
      current = 0;
      parts.forEach(function (p, i) { if (p.el && p.el.getBoundingClientRect().top <= window.innerHeight * 0.3) current = i; });
    }
    render();
    if (current && !on) parts[current].el.scrollIntoView({ block: "start", behavior: "instant" });
    else if (current) toBar();
  });

  window.ReaderSections = {
    active: function () { return on; },
    current: function () { return current ? parts[current].id : null; }
  };
  var first = location.hash.length > 1 ? doc.getElementById(idOf(location.hash)) : null;
  if (on) {
    history.scrollRestoration = "manual";
    current = first ? Math.max(0, partOf(first)) : 0;
    render();
    var y = history.state && history.state.y;
    if (first || typeof y === "number") {
      var place = function () { show(first, typeof y === "number" ? y : undefined, false); };
      place();
      /* The browser's own jump, fonts and pictures may still move the text: once more when loaded, unless the
         reader has started to scroll. */
      var moved = false, mark = function () { moved = true; };
      ["wheel", "touchstart", "keydown", "pointerdown"].forEach(function (n) { window.addEventListener(n, mark, { once: true, passive: true }); });
      window.addEventListener("load", function () { setTimeout(function () { if (!moved) place(); }, 0); });
    }
  } else render();
})();
