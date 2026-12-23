/* Lip strip of a chapter opening: Hide Lip, step-through and the "What if?" panel.
   Ported from the author's review page (planning/lip-comics/interactive-strips.html). No network, no timers,
   no storage except the Hide-Lip preference. Without this script the three printed panels show complete.
   The strip opens on panel 1 (author, 2026-12-18): Next pulses gently until the reader first reaches panel 3,
   Replay is off on panel 1, and the "What if?" panel shows only with panel 3. Readers who ask for reduced
   motion get the complete strip and no pulse.
   Copyright (c) 2026 Sajid Muhaimin Choudhury. All rights reserved. */
"use strict";
(function () {
  const KEY = "defla-hide-lip";
  const strips = Array.from(document.querySelectorAll("figure.lip-strip"));
  if (!strips.length) return;
  let hidden = false;
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  try { hidden = localStorage.getItem(KEY) === "true"; } catch (e) { /* not kept */ }

  // The fourth panel starts below the fold on phones: pulse its rings once it is half in view.
  const cueObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.5 && !entry.target.hidden) {
        entry.target.classList.add("cue");
        cueObserver.unobserve(entry.target);
      }
    }
  }, { threshold: 0.5 }) : null;

  const syncs = strips.map(strip => {
    const panel = strip.querySelector(".lip-whatif");
    const panels = Array.from(strip.querySelectorAll(".lip-panel"));
    const config = JSON.parse(strip.querySelector("script.lip-config").textContent);
    const live = panel.querySelector("[role=status]");
    const buttons = panel.querySelectorAll(".hotspot");

    // Animate the visible instances, which inherit their width from each use.
    // Shared static rings follow the outer frame in the base drawing.
    const [, ...controls] = panel.querySelectorAll("g[id$='-base'] [stroke-dasharray]");
    for (const ring of controls) ring.classList.add("cue-ring");
    for (const ring of panel.querySelectorAll("defs [stroke-dasharray]")) {
      const uses = panel.querySelectorAll('use[href="#' + ring.id + '"]');
      if (!uses.length) continue;
      for (const use of uses) {
        use.setAttribute("stroke-width", ring.getAttribute("stroke-width"));
        use.classList.add("cue-ring");
      }
      ring.removeAttribute("stroke-width");
    }

    let current = config.initial;
    function selectState(id) {
      current = id;
      for (const g of panel.querySelectorAll("[data-state]")) {
        g.toggleAttribute("hidden", g.dataset.state !== id);
        g.setAttribute("display", g.dataset.state === id ? "inline" : "none");
      }
      const state = config.states[id];
      for (const button of buttons) {
        const key = button.dataset.action, next = config.transitions[id][key];
        let label = config.controls[key].label;
        if (key === "S") label += " to " + config.states[next].S;
        if (key === "call" && state.S === "1") label = "Release the call button";
        if (key === "doors" && state.R === "1") label = "Lift leaves";
        if (key.startsWith("pick")) button.setAttribute("aria-pressed", String(next === id));
        if (key.startsWith("toggle")) label += " to " + next["ABC".indexOf(key.slice(-1))];
        if (key === "next" && id === "zero") label = "Replay from digit eight";
        button.setAttribute("aria-label", label);
        button.setAttribute("aria-disabled", String(!next));
      }
      // A new text node each time, so that the polite region announces every activation.
      live.replaceChildren(document.createTextNode(state.announcement));
    }
    for (const button of buttons) {
      const key = button.dataset.action, rect = config.controls[key];
      Object.assign(button.style, {
        left: (rect.left + rect.width / 2) + "%", top: "min(" + (rect.top + rect.height / 2) + "%, calc(100% - 23px))",
        width: rect.width + "%", height: rect.height + "%"
      });
      // Preserve distinct targets even when zoom leaves less than 7 mm per button.
      if (key === "call") button.style.left = "min(" + button.style.left + ", calc(65.95% - 22px), calc(81.55% - 44px), calc(100% - 66px))";
      if (key === "doors") button.style.left = "min(" + button.style.left + ", calc(100% - 22px))";
      button.onclick = () => {
        const next = config.transitions[current][key];
        if (next) {
          if (cueObserver) cueObserver.unobserve(panel);
          panel.classList.remove("cue");
          selectState(next);
        }
      };
    }
    // Mounted only while Lip is shown and all three printed panels are visible (the punchline lands first).
    return () => {
      const visible = !hidden && !panels[2].hidden;
      if (visible && panel.hidden) {
        panel.hidden = false;
        selectState(config.initial);
        if (cueObserver) cueObserver.observe(panel);
      } else if (!visible) {
        if (cueObserver) cueObserver.unobserve(panel);
        panel.classList.remove("cue");
        panel.hidden = true;
        live.replaceChildren();
      }
    };
  });
  const syncAll = () => { for (const s of syncs) s(); };

  strips.forEach(strip => {
    const tools = strip.querySelector(".lip-tools");
    const hide = tools.querySelector(".lip-hide");
    const panels = Array.from(strip.querySelectorAll(".lip-panel"));
    const [start, prev, next, all] = tools.querySelectorAll(".lip-replay button");
    const status = tools.querySelector(".lip-step");
    let n = 3;
    let reached = reduce;   // the reader has seen panel 3 (no more nudging)
    function show(k) {
      n = k;
      if (k === 3) reached = true;
      panels.forEach((p, i) => { p.hidden = i >= k; });
      start.disabled = prev.disabled = k === 1;
      next.disabled = all.disabled = k === 3;
      // a short, gentle pulse on Next at each step until panel 3 has been reached once
      next.classList.remove("lip-nudge");
      if (!reached) { void next.offsetWidth; next.classList.add("lip-nudge"); }
      status.textContent = k === 3 ? "All three panels" : k + " of 3 panels";
      const sr = document.createElement("span");
      sr.className = "lip-sr";
      sr.textContent = panels[k - 1].querySelector("svg").getAttribute("aria-label");
      status.append(sr);
      syncAll();
    }
    start.onclick = () => show(1);
    prev.onclick = () => show(n - 1);
    next.onclick = () => show(n + 1);
    all.onclick = () => show(3);
    hide.onclick = () => {
      hidden = !hidden;
      try { localStorage.setItem(KEY, String(hidden)); } catch (e) { /* not kept */ }
      preference();
    };
    show(reduce ? 3 : 1);
    tools.hidden = false;
  });
  function preference() {
    for (const strip of strips) {
      strip.classList.toggle("hide-lip", hidden);
      const hide = strip.querySelector(".lip-hide");
      hide.textContent = hidden ? "Show Lip" : "Hide Lip";
    }
    syncAll();
  }
  preference();
})();
