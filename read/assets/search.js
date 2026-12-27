/* Online reader: search of the whole book. The index (search-index.js, built by scripts/html/search_index.py)
   is loaded on the first search; the search itself runs in this browser and nothing typed leaves it.
   Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
(function () {
  "use strict";
  var MAX = 25, WEIGHT = { Glossary: 1.35, Definition: 1.3, Section: 1.2, Theorem: 1.15, Principle: 1.15, Exercise: 0.8,
    Challenge: 0.8, Complex: 0.8, Reference: 0.7, Listing: 0.85, Checkpoint: 0.8, Proof: 0.8 };

  /* ---- matching (no page needed: also run under Node by test_search.js) ------------------------------------ */
  /* Same length as the input, so a position in the plain form is a position in the text. */
  function plain(s) {
    return s.replace(/[\u00c0-\u024f]/g, function (c) { return c.normalize("NFD")[0]; }).toLowerCase()
      .replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[-\u2010-\u2015\u2212\u00a0\u2009\u202f]/g, " ");
  }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  /* One word of the query as a pattern: from the start of a word; plural, possessive and apostrophe are optional. */
  function pattern(w) {
    var p = w.replace(/'/g, "");
    if (p.length > 3 && /[a-z]s$/.test(p) && !/ss$/.test(p)) p = esc(p.slice(0, -1)) + "(?:'?s)?";
    else p = esc(p) + (/\d$/.test(p) ? "(?!\\.?\\d)" : "");   /* 1.4 is neither 1.41 nor 1.4.3 */
    return (/^[a-z0-9]/.test(w) ? "(?<![a-z0-9])" : "") + p;
  }
  function parse(q) {
    var words = plain(q).split(/[\s,;]+/).filter(function (w) { return w && !/^['".]+$/.test(w); });
    return words.slice(0, 8).map(function (w) { return { word: w, re: new RegExp(pattern(w), "g") }; });
  }
  function prepare(ix) {
    ix.items.forEach(function (it) {
      it.head = plain(it[2] + " " + it[3]);
      it.title = plain(it[3]);
      it.label = plain(it[2]);
      it.body = plain(it[5]);
      it.ctx = plain(it[4] + " " + ix.units[it[0]][1]);
      it.w = WEIGHT[it[2].split(" ")[0]] || 1;
    });
    return ix;
  }
  function count(re, s) { re.lastIndex = 0; var n = 0; while (n < 20 && re.exec(s)) n++; return n; }
  function rank(ix, terms, some) {
    var phrase = terms.map(function (t) { return pattern(t.word); }).join("[^a-z0-9]+"), hits = [];
    var whole = new RegExp("^" + phrase + "$"), run = new RegExp(phrase);
    ix.items.forEach(function (it, order) {
      var score = 0, own = 0, found = 0;
      for (var k = 0; k < terms.length; k++) {
        var h = count(terms[k].re, it.head), b = count(terms[k].re, it.body);
        if (h || b) { own++; found++; score += (h ? 12 : 0) + (b ? 2 + 3 * b / (b + 1 + it.body.length / 1500) : 0); }
        else if (count(terms[k].re, it.ctx)) { found++; score += 1; }
        else if (!some) return;
      }
      if (!own) return;
      if (whole.test(it.label)) score += 200;                 /* "Figure 6.3": that figure */
      else if (whole.test(it.title) || whole.test(it.head)) score += 45;
      else if (terms.length > 1 && run.test(it.head)) score += 20;
      if (terms.length > 1 && run.test(it.body)) score += 8;
      if (some) score *= found / terms.length;
      hits.push({ it: it, score: score * it.w, order: order });
    });
    return hits.sort(function (a, b) { return b.score - a.score || a.order - b.order; });
  }
  function search(ix, q) {
    var terms = parse(q);
    if (!terms.length) return { terms: terms, hits: [], some: false };
    var hits = rank(ix, terms, false), some = !hits.length && terms.length > 1;
    return { terms: terms, hits: some ? rank(ix, terms, true) : hits, some: some && true };
  }
  /* [start, end] of every match in s, in order, overlaps joined. */
  function spans(terms, s) {
    var p = plain(s), out = [];
    terms.forEach(function (t) {
      var m; t.re.lastIndex = 0;
      while ((m = t.re.exec(p)) && out.length < 400) out.push([m.index, m.index + m[0].length]);
    });
    out.sort(function (a, b) { return a[0] - b[0]; });
    return out.reduce(function (r, x) {
      var l = r[r.length - 1];
      if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else r.push(x);
      return r;
    }, []);
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { prepare: prepare, search: search, spans: spans, plain: plain }; return; }

  /* ---- the dialog ------------------------------------------------------------------------------------------- */
  var doc = document, openers = doc.querySelectorAll(".srch-open");
  if (!openers.length || !window.HTMLDialogElement) return;
  var me = doc.currentScript || doc.querySelector('script[src$="assets/search.js"]');
  var base = me.src.replace(/assets\/search\.js.*$/, "");
  var FIND = "defla-find", index = null, loading = null, box, input, list, status, more, shown = MAX, last = null;

  function make(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function load() {
    if (loading) return loading;
    loading = new Promise(function (ok, no) {
      var s = make("script");
      s.src = base + "assets/search-index.js";
      s.onload = function () { index = prepare(window.ReaderSearchIndex); ok(index); };
      s.onerror = function () { loading = null; no(); };
      doc.head.appendChild(s);
    });
    return loading;
  }
  function marked(el, text, terms, from, to) {
    var at = from;
    spans(terms, text).forEach(function (m) {
      if (m[0] < at || m[1] > to) return;
      el.appendChild(doc.createTextNode(text.slice(at, m[0])));
      el.appendChild(make("mark", "", text.slice(m[0], m[1])));
      at = m[1];
    });
    el.appendChild(doc.createTextNode(text.slice(at, to)));
  }
  /* About 170 characters around the first match, cut at spaces. */
  function snippet(el, text, terms) {
    var m = spans(terms, text)[0], a = Math.max(0, (m ? m[0] : 0) - 60), b = Math.min(text.length, a + 170);
    if (a) a = text.indexOf(" ", a) + 1 || a;
    if (b < text.length) b = Math.max(text.lastIndexOf(" ", b), m ? m[1] : a + 1);
    if (a) el.appendChild(doc.createTextNode("… "));
    marked(el, text, terms, a, b);
    if (b < text.length) el.appendChild(doc.createTextNode(" …"));
  }
  function row(hit) {
    var it = hit.it, li = make("li"), a = make("a");
    a.href = base + index.units[it[0]][0] + "/#" + it[1];
    var h = make("span", "sr-head");
    h.appendChild(make("span", "sr-kind", it[2] || "Book"));
    if (it[3]) { var t = make("span", "sr-title"); marked(t, it[3], last.terms, 0, it[3].length); h.appendChild(t); }
    a.appendChild(h);
    if (it[5]) { var s = make("span", "sr-text"); snippet(s, it[5], last.terms); a.appendChild(s); }
    var place = index.units[it[0]][1] + (it[4] ? " › " + it[4] : "");
    a.appendChild(make("span", "sr-place", place));
    li.appendChild(a);
    return li;
  }
  function draw() {
    list.textContent = "";
    last.hits.slice(0, shown).forEach(function (h) { list.appendChild(row(h)); });
    more.hidden = last.hits.length <= shown;
    var n = last.hits.length;
    status.textContent = !last.terms.length ? "Search the text, definitions, worked examples, exercises, figures, code and glossary."
      : !n ? "Nothing found. Try fewer or shorter words."
        : (last.some ? "No place has all the words; these have some of them: " : "") + n + (n === 1 ? " result" : " results");
  }
  function run() {
    if (!index) { status.textContent = "Loading the index …"; load().then(run, function () { status.textContent = "The search index could not be loaded."; }); return; }
    last = search(index, input.value);
    shown = MAX;
    draw();
    box.querySelector(".sr-scroll").scrollTop = 0;
  }
  function build() {
    box = make("dialog", "srch");
    box.setAttribute("aria-label", "Search the book");
    var form = make("form", "sr-form");
    form.method = "dialog";
    input = make("input");
    input.type = "search"; input.placeholder = "Search the book"; input.autocomplete = "off"; input.spellcheck = false;
    input.setAttribute("aria-label", "Search the book");
    var close = make("button", "sr-close", "Close");
    close.type = "button";
    form.appendChild(input); form.appendChild(close);
    status = make("p", "sr-status"); status.setAttribute("role", "status");
    var scroll = make("div", "sr-scroll");
    list = make("ol", "sr-list"); more = make("button", "sr-more", "Show more results"); more.type = "button"; more.hidden = true;
    scroll.appendChild(list); scroll.appendChild(more);
    box.appendChild(form); box.appendChild(status); box.appendChild(scroll);
    doc.body.appendChild(box);
    var timer;
    input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 90); });
    form.addEventListener("submit", function (e) { e.preventDefault(); clearTimeout(timer); run(); var a = list.querySelector("a"); if (a) a.click(); });
    close.addEventListener("click", function () { box.close(); });
    more.addEventListener("click", function () { var n = shown; shown += MAX; draw(); var a = list.querySelectorAll("a")[n]; if (a) a.focus(); });
    box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); box.close(); return; }   /* a search field would only be emptied */
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      var all = Array.prototype.slice.call(list.querySelectorAll("a")), i = all.indexOf(doc.activeElement);
      if (!all.length) return;
      e.preventDefault();
      i += e.key === "ArrowDown" ? 1 : -1;
      if (i < 0) input.focus(); else all[Math.min(i, all.length - 1)].focus();
    });
    list.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a || e.button) return;
      try { sessionStorage.setItem(FIND, JSON.stringify({ q: input.value, id: a.hash.slice(1), at: Date.now() })); } catch (err) { /* no highlight */ }
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (a.pathname === location.pathname) { box.close(); setTimeout(arrive, 0); }
    });
  }
  function open(q) {
    if (!box) build();
    if (box.open) return;
    clear();
    if (typeof q === "string") input.value = q;
    box.showModal();
    input.focus(); input.select();
    run();
  }

  /* ---- arrival: mark the words in the place that was opened, and go to the first one --------------------------- */
  function clear() { if (window.CSS && CSS.highlights) CSS.highlights.delete("reader-find"); }
  function arrive() {
    var f = null;
    try { f = JSON.parse(sessionStorage.getItem(FIND)); sessionStorage.removeItem(FIND); } catch (e) { return; }
    if (!f || Date.now() - f.at > 60000) return;
    var id; try { id = decodeURIComponent(f.id); } catch (e) { id = f.id; }
    var el = doc.getElementById(id), terms = parse(f.q), ranges = [];
    if (!el || !terms.length || id !== decodeURIComponent(location.hash.slice(1))) return;
    if (el.tagName === "DT") el = el.parentNode;
    var walk = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = walk.nextNode()) && ranges.length < 300) {
      if (n.parentElement.closest("svg, script, .lesson, .widget, .lip-strip")) continue;
      spans(terms, n.data).forEach(function (m) { var r = doc.createRange(); r.setStart(n, m[0]); r.setEnd(n, m[1]); ranges.push(r); });
    }
    if (window.CSS && CSS.highlights && window.Highlight) {
      var hl = new Highlight();
      ranges.forEach(function (r) { hl.add(r); });
      CSS.highlights.set("reader-find", hl);
    }
    /* A long section: bring its first match into view; a short box is already there. */
    var first = ranges.filter(function (r) { return r.getClientRects().length; })[0];
    if (first && el.tagName !== "DL") {
      var top = first.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.8) window.scrollBy({ top: top - window.innerHeight * 0.3, behavior: "instant" });
    }
  }

  openers.forEach(function (b) { b.hidden = false; b.addEventListener("click", function () { open(); }); });
  doc.addEventListener("keydown", function (e) {
    var typing = e.target.closest && e.target.closest("input, select, textarea, [contenteditable]");
    if ((e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) || ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k")) {
      e.preventDefault(); open();
    } else if (e.key === "Escape") clear();
  });
  if (doc.readyState === "complete") arrive(); else window.addEventListener("load", function () { setTimeout(arrive, 30); });   /* after sections.js has placed the page */
  var q = new URLSearchParams(location.search).get("q");
  if (q) open(q);
})();
