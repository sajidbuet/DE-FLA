/* The lectures as web slides: moving, the chapter over the slides, pen, thinking time, all slides, black screen.
   The presenter window of the teaching edition is in presenter.js, which the edition for students does not have.
   Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
(function () {
  "use strict";
  const $ = (q, at) => (at || document).querySelector(q), $$ = (q, at) => [...(at || document).querySelectorAll(q)];
  const el = (tag, props, kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...(kids || [])); return e; };
  const slides = $$(".slide"), M = slides.map((s) => JSON.parse(s.dataset.m)), body = document.body, KEY = body.dataset.key;
  const presenter = body.dataset.edition === "teach" && new URLSearchParams(location.search).has("presenter");
  const link = new BroadcastChannel(KEY + " " + location.pathname), watchers = [];
  let at = 0, typed = "";

  /* ---- where we are; also in the address, so that a reload returns here */
  function show(i, quiet) {
    const was = at;
    at = Math.max(0, Math.min(slides.length - 1, i));
    slides.forEach((s, k) => s.classList.toggle("on", k === at));
    history.replaceState(null, "", "#" + (at + 1));
    $("#where").textContent = `${at + 1} / ${slides.length}`;
    if (was !== at) { countdown(false); $("#say").textContent = slides[at].getAttribute("aria-label"); }
    ink();
    watchers.forEach((f) => f(at));
    if (!quiet) link.postMessage({ at });
  }
  const next = () => { if (at < slides.length - 1) show(at + 1); }, back = () => { if (at) show(at - 1); };
  link.onmessage = ({ data }) => { if (data.hello) link.postMessage({ at }); else if (data.chapter) { if (!presenter) act.chapter(); } else show(data.at, true); };

  /* ---- the chapter, opened over the slides at the place of this slide, and back to the same slide */
  const book = $("#chapter"), DIR = location.pathname.split("/").slice(-2)[0];
  let text = null, placed = -1, came = null;                                 /* placed: the slide for which the text was last moved */
  try { came = JSON.parse(sessionStorage.getItem(KEY + "-from")); sessionStorage.removeItem(KEY + "-from"); } catch (e) { /* no storage */ }
  const page = () => M[at].page || body.dataset.page, inside = () => { try { return text.contentWindow.SlidePlace ? text.contentWindow : null; } catch (e) { return null; } };
  function put() {                                                         /* the text at the place of this slide; not moved if it is there for this slide already */
    const w = inside(); if (!w) return;
    if (placed !== at) {
      const left = came && came.dir === DIR && came.slide === at + 1 && came.page === page() ? came : null;
      came = null;
      w.SlidePlace.go(left ? left.id : M[at].at, left ? left.top : undefined); placed = at;
    }
    w.SlidePlace.name("slide " + (at + 1));
  }
  function fetchText() {
    const want = "../../read/" + page() + "/";
    if (!text) {
      text = el("iframe", { title: "Chapter text" });
      text.onload = () => { const w = inside(); if (!w) return; w.document.fonts.ready.then(() => { put(); if (!book.classList.contains("off")) w.focus(); }); };
      text.src = want; book.append(text);
    } else if (!text.contentWindow.location.pathname.includes("/" + page() + "/")) { placed = -1; text.src = want; } else put();
  }
  function chapter(on) {
    if (on) { if (body.classList.contains("all")) all(false); fetchText(); book.classList.remove("off"); $("#tools").inert = $("#view").inert = true; text.contentWindow.focus(); return; }
    if (book.classList.contains("off")) return;
    book.classList.add("off"); $("#tools").inert = $("#view").inert = false; document.activeElement?.blur(); window.focus();      /* the keys come back to the slides */
  }
  if (!presenter) {
    window.SlideHost = { dir: DIR, back: () => chapter(false), to: (n) => { if (n - 1 !== at) { show(n - 1); placed = at; } chapter(false); } };
    addEventListener("load", () => setTimeout(() => { if (!text) fetchText(); }, 1500));                 /* ready before it is asked for */
  }

  /* ---- pen: one drawing per slide, kept while the page is open */
  const sheet = $("#ink"), g = sheet.getContext("2d"), strokes = slides.map(() => []), colour = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const dark = (c) => { const v = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)); return .3 * v[0] + .59 * v[1] + .11 * v[2] < 128; };
  let line = null;
  const spot = (e) => { const r = sheet.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2560, (e.clientY - r.top) / r.height * 1440]; };
  function ink() {
    g.clearRect(0, 0, 2560, 1440);
    if (!strokes[at].length) return;
    g.lineCap = g.lineJoin = "round"; g.lineWidth = 7; g.strokeStyle = colour(dark(M[at].bg) ? "--p-pen-dark" : "--p-pen");
    for (const s of strokes[at]) { g.beginPath(); s.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); }
  }
  sheet.addEventListener("pointerdown", (e) => { sheet.setPointerCapture(e.pointerId); strokes[at].push(line = [spot(e), spot(e)]); ink(); });
  sheet.addEventListener("pointermove", (e) => { if (line) { for (const p of e.getCoalescedEvents?.() || [e]) line.push(spot(p)); ink(); } });
  for (const t of ["pointerup", "pointercancel"]) sheet.addEventListener(t, () => { line = null; });

  /* ---- thinking time: the seconds printed on a question slide */
  let tick = 0;
  function countdown(on) {
    clearInterval(tick); tick = 0;
    const box = $("#count"), end = Date.now() + 1000 * (M[at].wait || 0);
    box.hidden = !on || !M[at].wait;
    if (box.hidden) return;
    const put = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); box.textContent = s || "Time"; if (!s) clearInterval(tick); };
    put(); tick = setInterval(put, 200);
  }
  $("#count").onclick = () => countdown(false);

  /* ---- keys, presenter remote, touch */
  const all = (on) => { body.classList.toggle("all", on); if (on) slides[at].scrollIntoView({ block: "center" }); else size(); };
  /* the controls folded into the button of the book, or not; the choice is kept */
  function fold(on) { body.classList.toggle("folded", on); document.activeElement?.blur(); try { localStorage.setItem(KEY + "-controls", on ? "folded" : "open"); } catch (e) { /* not kept */ } }
  if (!presenter) try { body.classList.toggle("folded", localStorage.getItem(KEY + "-controls") === "folded"); } catch (e) { /* open */ }
  const act = {
    next, back, fold: () => { if (!presenter) fold(!body.classList.contains("folded")); },
    chapter: () => (presenter ? link.postMessage({ chapter: true }) : chapter(book.classList.contains("off"))),
    all: () => all(!body.classList.contains("all")),
    full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()),
    pen() { $('[data-do="pen"]').setAttribute("aria-pressed", body.classList.toggle("pen")); }, wipe() { strokes[at] = []; ink(); },
    notes() { if ($('[data-do="notes"]')) open("?presenter" + location.hash, KEY + "-presenter", "width=1200,height=760"); },
    black: () => body.classList.toggle("black"), time: () => countdown($("#count").hidden),
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-do]"), s = e.target.closest?.(".slide");
    if (b) { if (e.detail) b.blur(); act[b.dataset.do](); }                  /* after the mouse, Space is for the slides again */
    else if (s && body.classList.contains("all")) { all(false); show(slides.indexOf(s)); }
  });
  const KEYS = { ArrowRight: "next", ArrowDown: "next", PageDown: "next", " ": "next", ArrowLeft: "back", ArrowUp: "back", PageUp: "back", Backspace: "back", c: "chapter", h: "fold", f: "full", F5: "full", o: "all", p: "pen", e: "wipe", n: "notes", b: "black", ".": "black", t: "time" };
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const on = e.composedPath()[0], k = e.key.length === 1 ? e.key.toLowerCase() : e.key, button = on.matches?.("button, a");
    if (k === "Escape") { if (!book.classList.contains("off")) chapter(false); else if (body.classList.contains("all")) all(false); return; }
    if (button && (k === " " || k === "Enter")) return;
    if (/^\d$/.test(k)) { typed += k; return; }
    if (k === "Enter") { const n = Number(typed); typed = ""; e.preventDefault(); return n ? show(n - 1) : next(); }
    typed = "";
    if (k === "Home" || k === "End") { e.preventDefault(); return show(k === "Home" ? 0 : slides.length - 1); }
    if (KEYS[k]) { e.preventDefault(); act[KEYS[k]](); }
  });
  let from = null;
  $("#view").addEventListener("touchstart", (e) => { from = !body.classList.contains("pen") && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  $("#view").addEventListener("touchend", (e) => {
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1];
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) dx < 0 ? next() : back();
    from = null;
  });
  let hide = 0;
  for (const t of ["pointermove", "pointerdown"]) addEventListener(t, () => { body.classList.add("moved"); clearTimeout(hide); hide = setTimeout(() => body.classList.remove("moved"), 2500); });

  function size() {
    const r = $("#view").getBoundingClientRect(), w = presenter ? r.width : innerWidth, h = presenter ? r.height : innerHeight;
    document.documentElement.style.setProperty("--s", Math.min(w / 1280, h / 720)); document.documentElement.style.setProperty("--n", innerWidth * .28 / 1280);
  }
  addEventListener("resize", size);
  if (presenter) { body.classList.add("presenter"); $('#tools [data-do="fold"]').remove(); $('#tools [data-do="notes"]').remove(); }
  window.Slides = { presenter, el, slides, watch: (f) => { watchers.push(f); f(at); } };
  size();
  show((parseInt(location.hash.slice(1), 10) || 1) - 1, true);
  if (presenter) link.postMessage({ hello: true });
})();
