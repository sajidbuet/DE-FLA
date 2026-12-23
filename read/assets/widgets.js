/* Interactive figures of the online reader (progressive enhancement). Each widget
   sits beside the worked example it extends and starts from that example's values;
   scripts/html/check_reader.py runs the pure functions below against the values the
   manuscript prints. No answers to exercises are computed or stored here.
   Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
(function (root) {
  "use strict";

  /* Readings of an N-bit pattern (Chapter 1: unsigned, sign-magnitude, two's complement). */
  function readings(value, width) {
    var full = Math.pow(2, width), msb = Math.pow(2, width - 1);
    value = ((value % full) + full) % full;
    var bin = value.toString(2);
    while (bin.length < width) bin = "0" + bin;
    var hexDigits = Math.ceil(width / 4), hex = value.toString(16).toUpperCase();
    while (hex.length < hexDigits) hex = "0" + hex;
    return {
      bits: bin,
      hex: hex,
      unsigned: value,
      signMagnitude: value >= msb ? -(value - msb) : value,
      twosComplement: value >= msb ? value - full : value
    };
  }

  /* Two-of-three vote of Chapter 2 (F = AB + BC + AC) and its truth-table row. */
  function vote(a, b, c) {
    return { row: a * 4 + b * 2 + c, f: (a & b) | (b & c) | (a & c) };
  }

  function minus(n) { return n < 0 || Object.is(n, -0) ? "−" + (-n) : String(n); }
  function group4(s) { return s.replace(/(\d{4})(?=\d)/g, "$1 "); }

  function initBits(box) {
    var width = parseInt(box.getAttribute("data-width"), 10) || 8;
    var start = parseInt(box.getAttribute("data-value"), 16) || 0;
    var value = start;
    var row = box.querySelector(".bits"), idx = box.querySelector(".bits-idx");
    var out = {};
    box.querySelectorAll("[data-out]").forEach(function (dd) { out[dd.getAttribute("data-out")] = dd; });
    var buttons = [];
    for (var i = width - 1; i >= 0; i--) {
      (function (bit) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("data-bit", "b" + bit);
        b.addEventListener("click", function () { value ^= (1 << bit); show(); });
        row.appendChild(b);
        var s = document.createElement("span");
        s.textContent = "b" + bit;
        s.setAttribute("aria-hidden", "true");
        idx.appendChild(s);
        if (bit % 4 === 0 && bit !== 0) {
          var g = document.createElement("span"); g.className = "gap"; row.appendChild(g);
          var g2 = document.createElement("span"); g2.className = "gap"; idx.appendChild(g2);
        }
        buttons.push({ el: b, bit: bit });
      })(i);
    }
    function show() {
      var r = readings(value, width);
      buttons.forEach(function (o) {
        var v = (value >> o.bit) & 1;
        o.el.textContent = String(v);
        o.el.setAttribute("aria-pressed", v ? "true" : "false");
        o.el.setAttribute("aria-label", "Bit " + o.bit + " (weight " + (o.bit === width - 1 ? "−" : "") + Math.pow(2, o.bit) + " in two's complement), value " + v);
      });
      out.hex.textContent = r.hex;
      out.bits.textContent = group4(r.bits);
      out.unsigned.textContent = String(r.unsigned);
      out.signMagnitude.textContent = minus(r.signMagnitude);
      out.twosComplement.textContent = minus(r.twosComplement);
    }
    box.querySelector("[data-act=reset]").addEventListener("click", function () { value = start; show(); });
    box.querySelector("[data-act=invert]").addEventListener("click", function () { value = (~value) & (Math.pow(2, width) - 1); show(); });
    show();
  }

  function initVote(box) {
    var state = [0, 1, 1];  // starts on row 3, the first 1-row the example names
    var tb = box.querySelector("tbody");
    var btns = box.querySelectorAll("[data-in]");
    var out = box.querySelector("output");
    for (var r = 0; r < 8; r++) {
      var tr = document.createElement("tr");
      var a = (r >> 2) & 1, b = (r >> 1) & 1, c = r & 1;
      [r, a, b, c, vote(a, b, c).f].forEach(function (v, k) {
        var td = document.createElement(k === 0 ? "th" : "td");
        if (k === 0) td.setAttribute("scope", "row");
        td.textContent = String(v);
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    }
    function show() {
      var v = vote(state[0], state[1], state[2]);
      btns.forEach(function (bt) {
        var k = parseInt(bt.getAttribute("data-in"), 10);
        bt.textContent = String(state[k]);
        bt.setAttribute("aria-pressed", state[k] ? "true" : "false");
        bt.setAttribute("aria-label", "Sensor " + "ABC"[k] + ", value " + state[k]);
      });
      tb.querySelectorAll("tr").forEach(function (tr, i) {
        if (i === v.row) tr.setAttribute("aria-current", "true"); else tr.removeAttribute("aria-current");
      });
      out.textContent = "Row " + v.row + ": A = " + state[0] + ", B = " + state[1] + ", C = " + state[2] +
        "  →  F = " + v.f + (v.f ? " (fan on)" : " (fan off)");
    }
    btns.forEach(function (bt) {
      bt.addEventListener("click", function () { var k = parseInt(bt.getAttribute("data-in"), 10); state[k] ^= 1; show(); });
    });
    box.querySelector("[data-act=reset]").addEventListener("click", function () { state = [0, 1, 1]; show(); });
    show();
  }

  var api = {
    readings: readings, vote: vote,
    init: function (doc) {
      doc.querySelectorAll(".widget[data-widget]").forEach(function (box) {
        var kind = box.getAttribute("data-widget");
        if (!box.hidden) return;
        if (kind === "bits") initBits(box);
        else if (kind === "vote") initVote(box);
        else return;
        box.hidden = false;
      });
    }
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ReaderWidgets = api;
})(this);
