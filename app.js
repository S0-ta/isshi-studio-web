// ISSHI STUDIO v4 — Scrollytelling Timeline & Tactical HUD Controller

(function () {
  var DATA = window.ISSHI_DATA;

  // Scene progress windows: [fadeInStart, holdStart, holdEnd, fadeOutEnd]
  var SCENE_WINDOWS = [
    [0.00, 0.00, 0.11, 0.18], // 0: GENESIS
    [0.16, 0.21, 0.31, 0.37], // 1: TWO PERSPECTIVES
    [0.35, 0.40, 0.54, 0.60], // 2: FRAGMENTS (Horizontal Rail)
    [0.58, 0.63, 0.71, 0.76], // 3: IDENTITY & MAKING
    [0.74, 0.79, 0.87, 0.92], // 4: STANDBY UNIT & LOG
    [0.90, 0.94, 1.00, 1.00]  // 5: QUIET COMMS
  ];

  var appState = {
    theme: "b",          // Default: Tactical HUD
    accent: "cyan-red",  // Default: Black + Cyan + Red Alert Point
    lang: "jp",
    blend: 0.5,
    workFilter: "all",
    identityTab: "naming",
    anatomyLayer: "all",
    openLogId: "log-01",
    rawProgress: 0,
    smoothProgress: 0,
    velocity: 0,
    reducedMotion: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  };

  function readUrlParams() {
    try {
      var params = new URLSearchParams(window.location.search);
      var t = params.get("theme");
      var a = params.get("accent");
      var l = params.get("lang");
      if (t === "a" || t === "b") appState.theme = t;
      if (a === "cyan-red" || a === "cyan" || a === "red") appState.accent = a;
      if (l === "jp" || l === "en") appState.lang = l;
    } catch (e) {}
  }

  function syncUrlParams() {
    try {
      var url = new URL(window.location.href);
      url.searchParams.set("theme", appState.theme);
      url.searchParams.set("accent", appState.accent);
      url.searchParams.set("lang", appState.lang);
      window.history.replaceState({}, "", url.toString());
    } catch (e) {}
  }

  function dict() {
    return DATA.i18n[appState.lang];
  }

  function jumpToProgress(targetP) {
    var track = document.getElementById("scroll-track");
    if (!track) return;
    var maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: Math.round(maxScroll * Math.max(0, Math.min(1, targetP))),
      behavior: appState.reducedMotion ? "auto" : "smooth"
    });
  }

  function applyThemeAndAccent() {
    var html = document.documentElement;
    html.setAttribute("data-theme", appState.theme);
    html.setAttribute("data-accent", appState.accent);

    if (window.ISSHI_CANVAS) {
      window.ISSHI_CANVAS.setTheme(appState.theme, appState.accent);
    }

    document.querySelectorAll("[data-set-theme]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-set-theme") === appState.theme);
    });

    var accentGroup = document.getElementById("dock-accent-group");
    if (accentGroup) accentGroup.classList.toggle("is-dimmed", appState.theme === "a");

    document.querySelectorAll("[data-set-accent]").forEach(function (btn) {
      btn.classList.toggle("is-active", appState.theme === "b" && btn.getAttribute("data-set-accent") === appState.accent);
    });

    var badge = document.getElementById("hero-mode-badge");
    if (badge) {
      badge.textContent = appState.theme === "a" ? dict().hero.modeLabelA : dict().hero.modeLabelB;
    }

    syncUrlParams();
  }

  function injectStaticAssets() {
    var headerSym = document.getElementById("header-logo-symbol");
    if (headerSym) headerSym.innerHTML = DATA.logos.symbol;

    var footerStamp = document.getElementById("footer-logo-stamp");
    if (footerStamp) footerStamp.innerHTML = DATA.logos.full;

    var silMask = document.getElementById("unit-silhouette-mask");
    if (silMask && window.ISSHI_SILHOUETTE_URI) {
      var uriVal = 'url("' + window.ISSHI_SILHOUETTE_URI + '")';
      silMask.style.webkitMaskImage = uriVal;
      silMask.style.maskImage = uriVal;
    }

    // Build left telemetry pitch bars
    var barsEl = document.getElementById("pitch-bars");
    if (barsEl) {
      barsEl.innerHTML = "";
      for (var i = 0; i < 18; i++) {
        var b = document.createElement("span");
        b.className = "pitch-bar";
        barsEl.appendChild(b);
      }
    }
  }

  function renderSceneRail() {
    var rail = document.getElementById("scene-rail");
    if (!rail) return;
    rail.innerHTML = "";
    dict().chapters.forEach(function (ch, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rail-node" + (idx === 4 ? " is-alert-node" : "");
      btn.setAttribute("data-rail-idx", String(idx));
      btn.innerHTML = '<span class="rail-label">' + ch.num + " " + ch.label + '</span><span class="rail-pip"></span>';
      btn.addEventListener("click", function () {
        jumpToProgress(ch.progress);
      });
      rail.appendChild(btn);
    });
  }

  function renderTextTranslations() {
    var d = dict();
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var path = el.getAttribute("data-i18n").split(".");
      var val = d;
      for (var i = 0; i < path.length; i++) {
        val = (val && typeof val === "object" && path[i] in val) ? val[path[i]] : null;
      }
      if (typeof val === "string") el.textContent = val;
    });

    var nameInput = document.getElementById("contact-name");
    var emailInput = document.getElementById("contact-email");
    var msgInput = document.getElementById("contact-message");
    if (nameInput) nameInput.placeholder = d.contact.form.namePlaceholder;
    if (emailInput) emailInput.placeholder = d.contact.form.emailPlaceholder;
    if (msgInput) msgInput.placeholder = d.contact.form.msgPlaceholder;

    var selectEl = document.getElementById("contact-type");
    if (selectEl) {
      var prevIdx = Math.max(0, selectEl.selectedIndex);
      selectEl.innerHTML = "";
      d.contact.form.types.forEach(function (label) {
        var opt = document.createElement("option");
        opt.value = label;
        opt.textContent = label;
        selectEl.appendChild(opt);
      });
      selectEl.selectedIndex = Math.min(prevIdx, d.contact.form.types.length - 1);
    }

    var headerLangBtn = document.getElementById("header-lang-toggle");
    if (headerLangBtn) headerLangBtn.textContent = appState.lang === "jp" ? "JP / EN" : "EN / JP";

    document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-set-lang") === appState.lang);
    });

    var badge = document.getElementById("hero-mode-badge");
    if (badge) badge.textContent = appState.theme === "a" ? d.hero.modeLabelA : d.hero.modeLabelB;

    renderSceneRail();
  }

  function updatePerspectivesUI() {
    var sotaPct = Math.round((1 - appState.blend) * 100);
    var machiPct = 100 - sotaPct;

    var rLeft = document.getElementById("persp-readout-left");
    var rRight = document.getElementById("persp-readout-right");
    if (rLeft) rLeft.textContent = "SOLID / SOTA : " + sotaPct + "%";
    if (rRight) rRight.textContent = "LINE / MACHI : " + machiPct + "%";

    var cSota = document.getElementById("perspective-card-sota");
    var cMachi = document.getElementById("perspective-card-machi");
    if (cSota) cSota.classList.toggle("is-emphasized", appState.blend < 0.38);
    if (cMachi) cMachi.classList.toggle("is-emphasized", appState.blend > 0.62);

    var slider = document.getElementById("persp-slider");
    if (slider) slider.value = Math.round(appState.blend * 100);

    document.querySelectorAll("[data-persp-preset]").forEach(function (btn) {
      var target = parseFloat(btn.getAttribute("data-persp-preset"));
      btn.classList.toggle("is-active", Math.abs(appState.blend - target) < 0.08);
    });

    if (window.ISSHI_CANVAS) window.ISSHI_CANVAS.setBlend(appState.blend);
  }

  function renderHorizontalFragments() {
    var d = dict();
    var filtersEl = document.getElementById("works-category-filters");
    if (filtersEl) {
      filtersEl.innerHTML = "";
      Object.keys(d.works.filters).forEach(function (key) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "filter-btn" + (appState.workFilter === key ? " is-active" : "");
        btn.textContent = d.works.filters[key];
        btn.addEventListener("click", function () {
          appState.workFilter = key;
          renderHorizontalFragments();
        });
        filtersEl.appendChild(btn);
      });
    }

    var trackEl = document.getElementById("h-rail-track");
    if (!trackEl) return;
    trackEl.innerHTML = "";

    var filtered = DATA.works.filter(function (w) {
      return appState.workFilter === "all" || w.category === appState.workFilter;
    });

    var registered = [];
    filtered.forEach(function (w) {
      var info = w[appState.lang];
      var card = document.createElement("article");
      card.className = "h-work";

      var frame = document.createElement("div");
      frame.className = "hud-panel h-work-frame";

      var canvas = document.createElement("canvas");
      frame.appendChild(canvas);

      var idBadge = document.createElement("span");
      idBadge.className = "h-work-id";
      idBadge.textContent = "OBJ-" + w.num;
      frame.appendChild(idBadge);

      var cue = document.createElement("span");
      cue.className = "h-work-cue";
      cue.textContent = d.works.viewDetail;
      frame.appendChild(cue);

      var hoverPt = { x: 0.5, y: 0.5 };
      frame.addEventListener("mousemove", function (e) {
        var r = frame.getBoundingClientRect();
        hoverPt.x = (e.clientX - r.left) / Math.max(1, r.width);
        hoverPt.y = (e.clientY - r.top) / Math.max(1, r.height);
      }, { passive: true });
      frame.addEventListener("mouseleave", function () {
        hoverPt.x = 0.5;
        hoverPt.y = 0.5;
      });

      registered.push({ canvas: canvas, type: w.visualType, hover: hoverPt });

      var title = document.createElement("h3");
      title.className = "h-work-title";
      title.textContent = info.title;

      var sub = document.createElement("div");
      sub.className = "h-work-sub";
      sub.textContent = info.tag + " — " + w.year;

      card.appendChild(frame);
      card.appendChild(title);
      card.appendChild(sub);

      card.addEventListener("click", function () {
        openWorkModal(w);
      });

      trackEl.appendChild(card);
    });

    if (window.ISSHI_CANVAS) window.ISSHI_CANVAS.registerWorkCards(registered);
  }

  function openWorkModal(w) {
    var d = dict();
    var info = w[appState.lang];
    var modal = document.getElementById("work-modal");
    if (!modal) return;

    document.getElementById("modal-work-num").textContent = "OBJ-" + w.num + " // ARCHIVE";
    document.getElementById("modal-work-title").textContent = info.title;
    document.getElementById("modal-work-concept").textContent = info.concept;
    document.getElementById("modal-spec-creator-label").textContent = d.works.specCreator;
    document.getElementById("modal-spec-creator").textContent = w.creator.toUpperCase();
    document.getElementById("modal-spec-cat-label").textContent = d.works.specCategory;
    document.getElementById("modal-spec-cat").textContent = info.tag;
    document.getElementById("modal-spec-year-label").textContent = d.works.specYear;
    document.getElementById("modal-spec-year").textContent = w.year;
    document.getElementById("modal-spec-method-label").textContent = d.works.specMethod;
    document.getElementById("modal-spec-method").textContent = info.method;
    document.getElementById("modal-spec-note-label").textContent = d.works.specPerspective;
    document.getElementById("modal-spec-note").textContent = info.note;
    document.getElementById("modal-close-btn").textContent = d.works.modalClose;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    var mCanvas = document.getElementById("modal-work-canvas");
    if (window.ISSHI_CANVAS && mCanvas) {
      window.ISSHI_CANVAS.setModalWork(mCanvas, w.visualType);
    }
  }

  function closeAllModals() {
    var wm = document.getElementById("work-modal");
    var cm = document.getElementById("contact-modal");
    if (wm) {
      wm.classList.remove("is-open");
      wm.setAttribute("aria-hidden", "true");
    }
    if (cm) {
      cm.classList.remove("is-open");
      cm.setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
    if (window.ISSHI_CANVAS) window.ISSHI_CANVAS.setModalWork(null, null);
  }

  function renderIdentityTabs() {
    var tabsData = dict().identity.tabs;
    var tabListEl = document.getElementById("identity-tabs");
    var panelEl = document.getElementById("identity-panel");
    if (!tabListEl || !panelEl) return;

    tabListEl.innerHTML = "";
    var activeTab = tabsData[0];

    tabsData.forEach(function (tab) {
      if (tab.id === appState.identityTab) activeTab = tab;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "identity-tab-btn" + (tab.id === appState.identityTab ? " is-active" : "");
      btn.innerHTML = '<span class="identity-tab-num">' + tab.num + '</span><span class="identity-tab-label">' + tab.label + "</span>";
      btn.addEventListener("click", function () {
        appState.identityTab = tab.id;
        renderIdentityTabs();
      });
      tabListEl.appendChild(btn);
    });

    panelEl.innerHTML = "";
    var head = document.createElement("div");
    var h3 = document.createElement("h3");
    h3.className = "identity-heading";
    h3.textContent = activeTab.heading;
    var p = document.createElement("p");
    p.className = "identity-body";
    p.textContent = activeTab.body;
    head.appendChild(h3);
    head.appendChild(p);
    panelEl.appendChild(head);

    if (activeTab.id === "logo" && activeTab.anatomyParts) {
      var box = document.createElement("div");
      var stage = document.createElement("div");
      stage.className = "anatomy-stage";
      stage.setAttribute("data-active-layer", appState.anatomyLayer);
      stage.innerHTML = DATA.logos.full;

      var controls = document.createElement("div");
      controls.className = "anatomy-controls";

      var cap = document.createElement("p");
      cap.className = "anatomy-caption";

      function setAnatomy(lid) {
        appState.anatomyLayer = lid;
        stage.setAttribute("data-active-layer", lid);
        controls.querySelectorAll(".anatomy-btn").forEach(function (b) {
          b.classList.toggle("is-active", b.getAttribute("data-layer-btn") === lid);
        });
        var item = activeTab.anatomyParts.find(function (x) { return x.layer === lid; }) || activeTab.anatomyParts[0];
        cap.textContent = item.desc;
      }

      activeTab.anatomyParts.forEach(function (part) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "anatomy-btn";
        b.setAttribute("data-layer-btn", part.layer);
        b.textContent = part.label;
        b.addEventListener("click", function () { setAnatomy(part.layer); });
        controls.appendChild(b);
      });

      stage.querySelectorAll("g[data-layer]").forEach(function (gEl) {
        var lid = gEl.getAttribute("data-layer");
        gEl.addEventListener("mouseenter", function () { setAnatomy(lid); });
        gEl.addEventListener("click", function () { setAnatomy(lid); });
      });

      box.appendChild(stage);
      box.appendChild(controls);
      box.appendChild(cap);
      panelEl.appendChild(box);
      setAnatomy(appState.anatomyLayer);
    } else if (activeTab.meta) {
      var grid = document.createElement("div");
      grid.className = "identity-meta-grid";
      activeTab.meta.forEach(function (m) {
        var cell = document.createElement("div");
        cell.className = "identity-meta-cell";
        cell.innerHTML = '<div class="identity-meta-key">' + m.k + '</div><div class="identity-meta-val">' + m.v + "</div>";
        grid.appendChild(cell);
      });
      panelEl.appendChild(grid);
    }
  }

  function renderStudioLogs() {
    var listEl = document.getElementById("studio-log-list");
    if (!listEl) return;
    listEl.innerHTML = "";

    DATA.logs.forEach(function (item) {
      var info = item[appState.lang];
      var wrap = document.createElement("div");
      wrap.className = "log-item" + (appState.openLogId === item.id ? " is-open" : "");

      var isAlert = item.tag === "STANDBY" || item.tag === "BOOT LOG";
      var trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "log-trigger";
      trigger.innerHTML =
        '<span class="log-date">' + item.date + '</span>' +
        '<div><span class="log-tag' + (isAlert ? ' is-alert' : '') + '">' + item.tag + '</span>' +
        '<h4 class="log-item-title">' + info.title + '</h4></div>' +
        '<span class="mono" style="color:var(--accent);">' + (appState.openLogId === item.id ? "-" : "+") + "</span>";

      var body = document.createElement("div");
      body.className = "log-body";
      body.innerHTML = "<strong>" + info.summary + "</strong><br>" + info.detail;

      trigger.addEventListener("click", function () {
        appState.openLogId = appState.openLogId === item.id ? null : item.id;
        renderStudioLogs();
      });

      wrap.appendChild(trigger);
      wrap.appendChild(body);
      listEl.appendChild(wrap);
    });
  }

  function calcSceneEnvelope(p, win) {
    var inS = win[0], holdS = win[1], holdE = win[2], outE = win[3];
    if (p < inS || (outE < 1.0 && p > outE)) {
      return { opacity: 0, phase: p < inS ? -1 : 1 };
    }
    if (p >= holdS && p <= holdE) {
      return { opacity: 1, phase: 0 };
    }
    if (p < holdS) {
      var tIn = (p - inS) / Math.max(0.001, holdS - inS);
      return { opacity: tIn, phase: tIn - 1 }; // -1 -> 0
    }
    var tOut = (p - holdE) / Math.max(0.001, outE - holdE);
    return { opacity: 1 - tOut, phase: tOut }; // 0 -> +1
  }

  function updateScrollytellingFrame() {
    var track = document.getElementById("scroll-track");
    if (!track) return;
    var maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    appState.rawProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));

    if (appState.reducedMotion) {
      appState.velocity = 0;
      appState.smoothProgress = appState.rawProgress;
    } else {
      appState.velocity = appState.rawProgress - appState.smoothProgress;
      appState.smoothProgress += appState.velocity * 0.095;
    }

    var p = appState.smoothProgress;
    var vel = appState.velocity;

    if (window.ISSHI_CANVAS) {
      window.ISSHI_CANVAS.setProgress(p, vel);
    }

    // Update Scene Opacities, Transforms & Pointer-Events Isolation
    var currentIdx = 0;
    var bestOp = -1;
    var motionBlur = appState.reducedMotion ? 0 : Math.min(3.5, Math.abs(vel) * 110);

    for (var i = 0; i < SCENE_WINDOWS.length; i++) {
      var sceneEl = document.getElementById("scene-" + i);
      if (!sceneEl) continue;
      var env = calcSceneEnvelope(p, SCENE_WINDOWS[i]);

      if (env.opacity > bestOp) {
        bestOp = env.opacity;
        currentIdx = i;
      }

      if (env.opacity <= 0.01) {
        sceneEl.style.opacity = "0";
        sceneEl.style.visibility = "hidden";
        sceneEl.classList.remove("is-active");
      } else {
        sceneEl.style.visibility = "visible";
        sceneEl.style.opacity = env.opacity.toFixed(3);
        var scaleVal = 1 + env.phase * 0.06;
        var yShift = -env.phase * 26;
        sceneEl.style.transform = "translate3d(0, " + yShift.toFixed(1) + "px, 0) scale(" + scaleVal.toFixed(4) + ")";
        sceneEl.style.filter = motionBlur > 0.2 ? "blur(" + motionBlur.toFixed(1) + "px)" : "none";
        sceneEl.classList.toggle("is-active", env.opacity > 0.35);
      }
    }

    // Scene 02 Horizontal Rail translation
    var railTrack = document.getElementById("h-rail-track");
    var railViewport = document.getElementById("h-rail-viewport");
    var railReadout = document.getElementById("rail-scroll-readout");
    if (railTrack && railViewport) {
      var w2 = SCENE_WINDOWS[2];
      var railT = Math.max(0, Math.min(1, (p - w2[0]) / (w2[3] - w2[0])));
      var overflow = Math.max(0, railTrack.scrollWidth - railViewport.clientWidth);
      var leadMargin = Math.min(80, railViewport.clientWidth * 0.06);
      var tx = leadMargin - railT * (overflow + leadMargin * 2);
      var skew = appState.reducedMotion ? 0 : Math.max(-4, Math.min(4, vel * -110));
      railTrack.style.transform = "translate3d(" + tx.toFixed(1) + "px, 0, 0) skewX(" + skew.toFixed(2) + "deg)";
      if (railReadout) railReadout.textContent = "HORIZONTAL SCAN: " + String(Math.round(railT * 100)).padStart(2, "0") + "%";
    }

    // Scene 04 Rising Silhouette Scale & Parallax
    var silWrap = document.getElementById("unit-silhouette-wrap");
    if (silWrap) {
      var w4 = SCENE_WINDOWS[4];
      var silT = Math.max(0, Math.min(1, (p - w4[0]) / (w4[3] - w4[0])));
      var silScale = 0.86 + silT * 0.16;
      var silY = (1 - silT) * 32 - 10;
      silWrap.style.transform = "translate3d(0, " + silY.toFixed(1) + "px, 0) scale(" + silScale.toFixed(3) + ")";
    }

    // HUD Telemetry Readouts
    var teleSec = document.getElementById("tele-sector");
    var telePos = document.getElementById("tele-pos");
    var teleVel = document.getElementById("tele-vel");
    var pitchPct = document.getElementById("pitch-pct");
    var rulerTop = document.getElementById("hud-ruler-top");
    var ch = dict().chapters[currentIdx];

    if (teleSec && ch) teleSec.textContent = dict().hud.sectorPrefix + "-" + ch.num + " // " + ch.label;
    if (telePos) telePos.textContent = (p * 780).toFixed(1).padStart(5, "0") + "m";
    if (teleVel) teleVel.textContent = Math.abs(vel * 100).toFixed(2);
    if (pitchPct) pitchPct.textContent = String(Math.round(p * 100)).padStart(2, "0") + "%";
    if (rulerTop) rulerTop.style.backgroundPositionX = -(p * 640).toFixed(1) + "px";

    // Pitch Gauge Highlight Bar
    var bars = document.querySelectorAll("#pitch-bars .pitch-bar");
    if (bars.length > 0) {
      var activeBarIdx = Math.min(bars.length - 1, Math.floor(p * bars.length));
      bars.forEach(function (bar, idx) {
        bar.classList.toggle("is-major", idx === activeBarIdx && currentIdx !== 4);
        bar.classList.toggle("is-alert", idx === activeBarIdx && currentIdx === 4);
      });
    }

    // Right Timeline Active Node
    document.querySelectorAll("#scene-rail .rail-node").forEach(function (node) {
      node.classList.toggle("is-current", parseInt(node.getAttribute("data-rail-idx"), 10) === currentIdx);
    });

    if (!appState.reducedMotion) {
      requestAnimationFrame(updateScrollytellingFrame);
    }
  }

  function setupInteractions() {
    // Reticle pointer tracking
    var reticle = document.getElementById("cursor-reticle");
    if (reticle) {
      window.addEventListener("mousemove", function (e) {
        reticle.style.left = e.clientX + "px";
        reticle.style.top = e.clientY + "px";
        reticle.classList.add("is-active");
        var hit = e.target && e.target.closest("a, button, input, select, textarea, .h-work");
        reticle.classList.toggle("is-hover", !!hit);
      }, { passive: true });
    }

    document.querySelectorAll("[data-jump-progress]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        jumpToProgress(parseFloat(el.getAttribute("data-jump-progress")));
      });
    });

    // Bottom Comparison Dock
    document.querySelectorAll("[data-set-theme]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        appState.theme = btn.getAttribute("data-set-theme");
        applyThemeAndAccent();
      });
    });

    document.querySelectorAll("[data-set-accent]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        appState.accent = btn.getAttribute("data-set-accent");
        appState.theme = "b";
        applyThemeAndAccent();
      });
    });

    function switchLang(nextLang) {
      appState.lang = nextLang;
      renderTextTranslations();
      renderHorizontalFragments();
      renderIdentityTabs();
      renderStudioLogs();
      syncUrlParams();
    }

    document.querySelectorAll("[data-set-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchLang(btn.getAttribute("data-set-lang"));
      });
    });

    var headerLangBtn = document.getElementById("header-lang-toggle");
    if (headerLangBtn) {
      headerLangBtn.addEventListener("click", function () {
        switchLang(appState.lang === "jp" ? "en" : "jp");
      });
    }

    // Two Perspectives Controls
    var perspSlider = document.getElementById("persp-slider");
    if (perspSlider) {
      perspSlider.addEventListener("input", function () {
        appState.blend = parseInt(perspSlider.value, 10) / 100;
        updatePerspectivesUI();
      });
    }

    document.querySelectorAll("[data-persp-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        appState.blend = parseFloat(btn.getAttribute("data-persp-preset"));
        updatePerspectivesUI();
      });
    });

    // Modals (Work + Contact)
    var workModal = document.getElementById("work-modal");
    var contactModal = document.getElementById("contact-modal");
    var openContactBtn = document.getElementById("open-contact-modal-btn");

    if (openContactBtn && contactModal) {
      openContactBtn.addEventListener("click", function () {
        contactModal.classList.add("is-open");
        contactModal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
      });
    }

    document.getElementById("modal-close-btn").addEventListener("click", closeAllModals);
    document.getElementById("contact-modal-close").addEventListener("click", closeAllModals);

    [workModal, contactModal].forEach(function (m) {
      if (m) m.addEventListener("click", function (e) { if (e.target === m) closeAllModals(); });
    });

    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeAllModals();
    });

    var form = document.getElementById("contact-form");
    var feedback = document.getElementById("form-feedback");
    if (form && feedback) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        feedback.classList.add("is-visible");
        form.reset();
      });
    }

    if (appState.reducedMotion) {
      window.addEventListener("scroll", updateScrollytellingFrame, { passive: true });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    readUrlParams();
    injectStaticAssets();
    renderTextTranslations();
    renderHorizontalFragments();
    renderIdentityTabs();
    renderStudioLogs();
    updatePerspectivesUI();
    setupInteractions();

    if (window.ISSHI_CANVAS) window.ISSHI_CANVAS.init();
    applyThemeAndAccent();
    updateScrollytellingFrame();
  });
})();
