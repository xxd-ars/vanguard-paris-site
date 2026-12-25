// VanGuard homepage behaviors, ported from the "VanGuard Home v4" design:
// view switching, i18n, theme, the phased map pursuit demo, scroll reveals,
// count-ups and comparison bars. Vanilla JS, no dependencies.
(function () {
  "use strict";

  var STR = window.VG_STR;
  var VIEWS = ["home", "how", "app", "pricing", "faq", "contact"];
  var reduced = document.documentElement.dataset.motion === "reduced";
  var state = { lang: "fr", view: "home", phase: 0 };

  function tGet(dict, path) {
    var cur = dict;
    var parts = path.split(".");
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  /* ── i18n ── */
  function updateMeta() {
    var t = STR[state.lang];
    document.title = state.view === "pricing" ? t.pricing.metaTitle : t.meta.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", state.view === "pricing" ? t.pricing.metaDesc : t.meta.desc);
  }

  function applyLang(lang, remember) {
    if (!Object.prototype.hasOwnProperty.call(STR, lang)) lang = "fr";
    state.lang = lang;
    var t = STR[lang];
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
    updateMeta();
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = tGet(t, el.getAttribute("data-i18n"));
      if (typeof v === "string") el.textContent = v;
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach(function (el) {
      var v = tGet(t, el.getAttribute("data-i18n-aria-label"));
      if (typeof v === "string") el.setAttribute("aria-label", v);
    });
    // Keep count-up formatting (prefix/suffix/thousands separator) in the
    // current language so a not-yet-revealed stat animates correctly.
    document.querySelectorAll("[data-count][data-i18n]").forEach(function (el) {
      var item = tGet(t, el.getAttribute("data-i18n").replace(/\.n$/, ""));
      if (item && item.pre !== undefined) {
        el.setAttribute("data-pre", item.pre);
        el.setAttribute("data-suf", item.suf);
        el.setAttribute("data-sep", item.sep);
      }
    });
    document.querySelectorAll(".lang-pill").forEach(function (b) {
      var on = b.dataset.lang === lang;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    if (burger) burger.setAttribute("aria-label", t.menuLabel ?? "Menu");
    if (remember) {
      try { localStorage.setItem("vg-lang", lang); } catch { /* private mode */ }
    }
    renderPhaseText();
  }

  /* ── theme ── */
  var THEME_COLORS = { light: "#FAF9F5", dark: "#141413" };
  function syncThemeColor(theme) {
    // Keep the browser chrome (address bar / status bar) on the ACTIVE
    // theme — the meta tags' media attributes only track the OS scheme,
    // which a manual toggle can disagree with.
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      m.setAttribute("content", THEME_COLORS[theme]);
    });
  }
  function toggleTheme() {
    var next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    syncThemeColor(next);
    try { localStorage.setItem("vg-theme", next); } catch { /* private mode */ }
  }

  /* ── mobile burger menu ── */
  var siteNav = document.querySelector(".site-nav");
  var burger = document.getElementById("navBurger");
  var navMenu = document.getElementById("navMenu");
  function setMenu(open) {
    if (!siteNav) return;
    siteNav.classList.toggle("menu-open", open);
    if (burger) burger.setAttribute("aria-expanded", String(open));
    if (navMenu) navMenu.inert = !open;
  }
  function closeMenu() { setMenu(false); }

  /* ── views (hash-routed: /, #how, #app, #pricing, #faq, #contact) ── */
  function setView(v, push) {
    if (VIEWS.indexOf(v) === -1) v = "home";
    state.view = v;
    updateMeta();
    document.querySelectorAll("main[data-view]").forEach(function (m) {
      m.classList.toggle("active", m.dataset.view === v);
    });
    document.querySelectorAll(".nav-tab, .nav-menu-link").forEach(function (b) {
      b.classList.toggle("active", b.dataset.goto === v);
      if (b.dataset.goto === v) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    closeFaq();
    closeMenu();
    if (push) {
      history.pushState(null, "", v === "home" ? location.pathname + location.search : "#" + v);
    }
    try { window.scrollTo({ top: 0, behavior: "instant" }); } catch { window.scrollTo(0, 0); }
    if (v === "app") {
      var video = document.querySelector(".video-box video");
      if (video && video.paused) video.play().catch(function () { /* autoplay blocked */ });
      // Rejoue la démo du mockup depuis le début à chaque visite de la vue.
      var ph = document.querySelector(".ph-overlay");
      if (!reduced && ph && ph.setCurrentTime) {
        try { ph.setCurrentTime(0); } catch { /* SMIL indisponible */ }
      }
    }
    // The hero pursuit demo only needs to burn cycles while it's on screen.
    if (v === "home") startDemo();
    else stopDemo();
  }

  function route() {
    setView(location.hash.replace(/^#\/?/, "") || "home", false);
  }

  /* ── FAQ accordion ── */
  function closeFaq() {
    document.querySelectorAll(".faq-item.open").forEach(function (f) {
      f.classList.remove("open");
      f.querySelector(".faq-q").setAttribute("aria-expanded", "false");
    });
  }

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".site-nav")) closeMenu();
    var goto = e.target.closest("[data-goto]");
    if (goto) {
      if (goto.tagName === "A" && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
      e.preventDefault();
      setView(goto.dataset.goto, true);
      var heading = document.querySelector('main.active h1');
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
      return;
    }
    var pause = e.target.closest("#launchPause");
    if (pause) {
      var paused = pause.getAttribute("aria-pressed") !== "true";
      pause.setAttribute("aria-pressed", String(paused));
      pause.closest(".launch-banner").classList.toggle("is-paused", paused);
      pause.setAttribute("data-i18n-aria-label", paused ? "promo.resume" : "promo.pause");
      pause.setAttribute("aria-label", STR[state.lang].promo[paused ? "resume" : "pause"]);
      return;
    }
    var pill = e.target.closest(".lang-pill");
    if (pill) { applyLang(pill.dataset.lang, true); return; }
    if (e.target.closest("#themeToggle")) { toggleTheme(); return; }
    if (e.target.closest("#navBurger")) { setMenu(!siteNav.classList.contains("menu-open")); return; }
    var q = e.target.closest(".faq-q");
    if (q) {
      var item = q.parentElement;
      var wasOpen = item.classList.contains("open");
      closeFaq();
      if (!wasOpen) {
        item.classList.add("open");
        q.setAttribute("aria-expanded", "true");
      }
    }
  });
  window.addEventListener("popstate", route);
  window.addEventListener("hashchange", route);
  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu();
  });

  /* ── hero map demo: arrive → parked → creep → alarm → pursuit ── */
  var mapCard = document.getElementById("mapCard");
  var vanEl = document.getElementById("mapVan");
  var routeEl = document.getElementById("mapRoute");
  var statusEl = document.getElementById("mapStatus");
  var timeEl = document.getElementById("mapTime");
  var agoEl = document.getElementById("mapAgo");
  var coordsEl = document.getElementById("mapCoords");
  var speedEl = document.getElementById("mapSpeed");

  var ARRIVE = [[-40, 246], [174, 192], [239, 176], [272, 233], [250, 230]];
  var ESCAPE = [[250, 230], [262, 234], [272, 233], [297, 278], [310, 299], [335, 318], [343, 344], [348, 364], [361, 384], [373, 407], [385, 428], [391, 450], [396, 462], [404, 470], [414, 478], [425, 481], [444, 498], [462, 514], [490, 542], [519, 571]];
  var PHASES = [4200, 3600, 2400, 3200, 5200];
  var TIMES = ["22:36", "22:47", "22:51:04", "22:51:09", "22:51 → …"];
  var phaseStart = 0;

  function mkPath(P) {
    var segs = [], total = 0;
    for (var i = 0; i < P.length - 1; i++) {
      var l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
      segs.push(l);
      total += l;
    }
    return { segs: segs, total: total };
  }
  var arr = mkPath(ARRIVE), esc = mkPath(ESCAPE);

  function pathPoint(P, segs, total, dist) {
    var d = Math.max(0, Math.min(dist, total));
    for (var i = 0; i < segs.length; i++) {
      if (d <= segs[i]) {
        var f = segs[i] === 0 ? 0 : d / segs[i];
        return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f];
      }
      d -= segs[i];
    }
    return P[P.length - 1];
  }

  function renderPhaseText() {
    if (!statusEl) return;
    var t = STR[state.lang];
    var ph = state.phase;
    statusEl.textContent = [t.phDrive, t.phSafe, t.phSafe, t.toastTitle, t.phPursuit][ph];
    timeEl.textContent = TIMES[ph];
    agoEl.textContent = ph >= 3 ? t.updFast : t.updSlow;
  }

  var demoPhaseTimer = null;
  var demoRafId = null;
  var demoTelemetryTimer = null;

  function schedulePhase() {
    phaseStart = performance.now();
    demoPhaseTimer = setTimeout(function () {
      state.phase = (state.phase + 1) % 5;
      mapCard.dataset.phase = String(state.phase);
      renderPhaseText();
      schedulePhase();
    }, PHASES[state.phase]);
  }

  function frame(now) {
    var ph = state.phase;
    var elapsed = now - (phaseStart || now);
    var dur = PHASES[ph] || 1;
    var p = Math.min(1, elapsed / dur);
    var eio = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    var EDGE = 85, MID = 232;
    var pos, dash = 100;
    if (ph === 0) {
      pos = pathPoint(ARRIVE, arr.segs, arr.total, arr.total * eio);
    } else if (ph === 1) {
      pos = [250, 230];
    } else {
      var dist;
      if (ph === 2) dist = EDGE * p * p;
      else if (ph === 3) dist = EDGE + (MID - EDGE) * eio;
      else dist = MID + (esc.total - MID) * eio;
      pos = pathPoint(ESCAPE, esc.segs, esc.total, dist);
      dash = 100 * (1 - dist / esc.total);
    }
    vanEl.setAttribute("transform", "translate(" + pos[0].toFixed(1) + "," + pos[1].toFixed(1) + ")");
    routeEl.style.strokeDashoffset = dash;
    demoRafId = requestAnimationFrame(frame);
  }

  // Start/stop pair driven by setView: the phase chain, the rAF transform
  // loop and the fake-telemetry ticker all park when the home view (and its
  // map card) is off screen. Restarting always begins at phase 0 so a
  // returning visitor sees the whole story, not a random middle frame.
  function startDemo() {
    if (!mapCard || reduced || demoRafId !== null) return;
    state.phase = 0;
    mapCard.dataset.phase = "0";
    renderPhaseText();
    schedulePhase();
    demoRafId = requestAnimationFrame(frame);
    demoTelemetryTimer = setInterval(function () {
      if (document.hidden) return;
      var ph = state.phase;
      coordsEl.textContent = "48.86" + (60 + Math.floor(Math.random() * 30)) + " N · 2.37" + (10 + Math.floor(Math.random() * 60)) + " E";
      speedEl.textContent = (ph === 0 ? 26 + Math.floor(Math.random() * 12)
        : ph === 2 ? 6 + Math.floor(Math.random() * 8)
        : ph === 3 ? 28 + Math.floor(Math.random() * 14)
        : ph === 4 ? 40 + Math.floor(Math.random() * 16) : 0) + " km/h";
    }, 900);
  }

  function stopDemo() {
    if (demoPhaseTimer !== null) { clearTimeout(demoPhaseTimer); demoPhaseTimer = null; }
    if (demoRafId !== null) { cancelAnimationFrame(demoRafId); demoRafId = null; }
    if (demoTelemetryTimer !== null) { clearInterval(demoTelemetryTimer); demoTelemetryTimer = null; }
  }

  if (mapCard && reduced) {
    // Static calm scene: parked & locked at the depot.
    state.phase = 1;
    mapCard.dataset.phase = "1";
  }

  if (reduced) {
    // CSS animations honour the media query on their own; SMIL (<animate>,
    // <animateMotion>) does not — pause every SVG timeline at t=0 so the
    // pulse rings, curve draws and the phone pursuit hold a calm first frame.
    document.querySelectorAll("svg").forEach(function (svg) {
      if (typeof svg.pauseAnimations === "function") {
        try { svg.setCurrentTime(0); svg.pauseAnimations(); } catch { /* SMIL indisponible */ }
      }
    });
  }

  /* ── scroll reveals, count-ups, comparison bars ── */
  function runCount(el) {
    if (el.dataset.countdone) return;
    el.dataset.countdone = "1";
    var target = parseInt(el.getAttribute("data-count"), 10) || 0;
    var t0 = performance.now(), dur = 1400;
    var fmt = function (v) {
      // A language switch may happen while this count is still animating.
      var pre = el.getAttribute("data-pre") ?? "";
      var suf = el.getAttribute("data-suf") ?? "";
      var sep = el.getAttribute("data-sep") ?? "";
      var s = String(Math.round(v));
      if (sep) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
      return pre + s + suf;
    };
    var step = function (now) {
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      var translated = tGet(STR[state.lang], el.getAttribute("data-i18n") ?? "");
      el.textContent = p < 1 ? fmt(target * e) : (translated ?? fmt(target));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  if (!reduced && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        io.unobserve(el);
        var delay = parseInt(el.getAttribute("data-reveal") ?? "0", 10) || 0;
        setTimeout(function () {
          el.style.opacity = "1";
          el.style.transform = "translateY(0px)";
        }, delay);
        el.querySelectorAll("[data-count]").forEach(runCount);
        if (el.hasAttribute("data-count")) runCount(el);
        el.querySelectorAll("[data-bar]").forEach(function (b) { b.style.width = b.getAttribute("data-bar"); });
        if (el.hasAttribute("data-bar")) el.style.width = el.getAttribute("data-bar");
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -30px 0px" });

    document.querySelectorAll("[data-reveal]").forEach(function (el) {
      el.style.opacity = "0";
      el.style.transform = "translateY(24px)";
      el.style.transition = "opacity .8s cubic-bezier(.16,.7,.2,1), transform .8s cubic-bezier(.16,.7,.2,1)";
      el.querySelectorAll("[data-bar]").forEach(function (b) { b.style.width = "0%"; });
      io.observe(el);
    });
  }

  /* ── boot ── */
  applyLang(window.VG_INITIAL_LANG ?? "fr", false);
  route();
})();
