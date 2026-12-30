/* From the chapter to the slides and back; only in the copy of the reader beside the web slides (build_present.py).
   In the side navigation: "Present from here", the slide that belongs to the place being read. When the slides have opened this
   page over themselves (present.js), a button in the corner returns to them. places.js says which slide belongs to which place.
   Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
(function () {
  "use strict";
  var doc = document, me = doc.currentScript, SLIDES = new URL("./", me.src).href, KEY = me.getAttribute("data-key"), host = null;
  try { if (window.parent !== window && window.parent.SlideHost) host = window.parent.SlideHost; } catch (e) { /* a frame of another site */ }
  var page = (location.pathname.match(/\/read\/([\w-]+)\//) || [])[1], lectures = (window.SlidePlaces || {})[page] || [];
  var unit = doc.querySelector("#content > section[id]"), of = {}, places = [];

  /* the first slide about a place counts; a slide that only mentions it counts when there is no other */
  [0, 1].forEach(function (second) {
    lectures.forEach(function (l) { l.at.forEach(function (row) { row.slice(1).forEach(function (id, k) { if (!!k === !!second && !of[id]) of[id] = { dir: l.dir, name: l.name, slide: row[0] }; }); }); });
  });
  if (unit) places = Array.prototype.filter.call(unit.querySelectorAll("[id]"), function (e) { return of[e.id]; });

  function here() {
    if (!places.length) return null;
    var line = window.innerHeight * 0.4, one = window.ReaderSections, part = null, tops = Array.prototype.filter.call(unit.children, function (s) { return s.tagName === "SECTION" && s.id; });
    if (one && one.active()) part = one.current() && doc.getElementById(one.current());
    else tops.forEach(function (s) { if (s.getBoundingClientRect().top <= line) part = s; });
    var inside = places.filter(function (e) { return part ? part.contains(e) : !tops.some(function (s) { return s.contains(e); }); });
    var above = inside.filter(function (e) { return e.getBoundingClientRect().top <= line; });
    var best = above[above.length - 1] || inside[0];
    if (!best) best = part ? places.filter(function (e) { return e.compareDocumentPosition(part) & 4; }).pop() || places[0] : places[0];
    return { id: best.id, slide: of[best.id], top: Math.round(best.getBoundingClientRect().top) };
  }
  var icon = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M1.5 2.5h13v8.5h-13zM8 11v3M5 14h6"/></svg>';
  function make(cls) {
    var a = doc.createElement("a"); a.className = cls; a.innerHTML = icon + '<span class="pr-t"><b></b><small></small></span>';
    a.addEventListener("click", function (e) { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); leave(); });
    return a;
  }
  var search = doc.querySelector(".sidenav .sn-search"), bar = doc.querySelector(".bar-in"), links = [];
  if (places.length && search) { links.push(make("sn-present")); search.after(links[0]); }
  if (places.length && bar) { links.push(make("bar-link bar-present")); bar.append(links[links.length - 1]); }
  function label() {
    var h = here(); if (!h) return;
    links.forEach(function (a) {
      a.href = SLIDES + h.slide.dir + "/index.html#" + h.slide.slide;
      a.querySelector("b").textContent = a.classList.contains("bar-link") ? "Slides" : "Present from here";
      a.querySelector("small").textContent = h.slide.name + ", slide " + h.slide.slide;
      a.title = "Present from here: " + h.slide.name + ", slide " + h.slide.slide + " (C)";
      a.setAttribute("aria-label", a.title);
    });
  }
  /* to the slide of this place */
  function leave() {
    var h = here(); if (!h) return;
    if (host && host.dir === h.slide.dir) return host.to(h.slide.slide);
    try { sessionStorage.setItem(KEY + "-from", JSON.stringify({ dir: h.slide.dir, slide: h.slide.slide, page: page, id: h.id, top: h.top })); } catch (e) { /* the slide knows its place all the same */ }
    window.top.location.href = SLIDES + h.slide.dir + "/index.html#" + h.slide.slide;
  }
  var wait = 0;
  function soon() { if (!wait) wait = setTimeout(function () { wait = 0; label(); }, 120); }
  if (links.length) { window.addEventListener("scroll", soon, { passive: true }); window.addEventListener("resize", soon); window.addEventListener("load", soon); doc.addEventListener("reader:part", soon); label(); }

  /* over the slides: larger, for the classroom, and the way back to the slide left behind */
  if (host) {
    var root = doc.documentElement, back = doc.createElement("button");
    if (!(parseFloat(root.style.getPropertyValue("--zoom")) > 1.25)) root.style.setProperty("--zoom", 1.25);
    back.type = "button"; back.className = "to-slide"; back.innerHTML = icon + "<span></span>";
    back.addEventListener("click", function () { host.back(); });
    doc.body.append(back);
    doc.addEventListener("click", function (e) {              /* the list of lectures and other slides open in the whole window */
      var a = !e.defaultPrevented && e.target.closest("a[href]");
      if (a && a.href.indexOf(SLIDES) === 0) { e.preventDefault(); window.top.location.href = a.href; }
    });
  }
  window.SlidePlace = {
    /* show a place; top: its distance from the upper edge, when it was left there */
    go: function (id, top) {
      var el = id && doc.getElementById(id);
      if (!el) return false;
      history.replaceState(null, "", "#" + el.id);
      /* sections.js shows the section of an address when the browser moves through its history: the same way, without a new step */
      if (window.ReaderSections && window.ReaderSections.active()) window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
      else el.scrollIntoView({ block: "start", behavior: "instant" });
      if (typeof top !== "number" && el.tagName === "SECTION") return true;
      window.scrollBy({ top: el.getBoundingClientRect().top - (typeof top === "number" ? top : window.innerHeight * 0.14), behavior: "instant" });
      if (typeof top !== "number") { el.classList.remove("slide-here"); void el.offsetWidth; el.classList.add("slide-here"); }
      return true;
    },
    name: function (text) { if (host) { back.querySelector("span").textContent = "Back to " + text; back.title = "Back to " + text + " (C or Esc)"; } },
    here: here
  };
  doc.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var on = e.composedPath()[0];
    if (doc.querySelector("dialog[open]") || (on.matches && on.matches("input, select, textarea, [contenteditable]"))) return;
    if (e.key === "Escape" && host && !(on.closest && on.closest("details[open]"))) host.back();
    else if (e.key.toLowerCase() === "c") { if (host) host.back(); else leave(); }
  });
})();
