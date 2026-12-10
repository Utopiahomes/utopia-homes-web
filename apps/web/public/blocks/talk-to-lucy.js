/* Stoin site building block "talk-to-lucy" (perpetual, royalty-free license for this website's
   own use). A button that opens a Stoin Spaces meeting with Lucy in a panel on the page: the
   app's /talk page starts it (signed in: in the visitor's own company, Lucy told who they are
   and which page they were on; signed out: sign in or talk as a guest). Closing the panel
   leaves the meeting. The app must allow this site in its frame-ancestors.
   Ray, 2026-11-16: the button shows Lucy herself (her moving face, "Online now") and says
   "Talk with Lucy", like walking up to a saleswoman, not opening a chatbot. Signed out, the
   visitor goes straight to her, one-on-one; what they tell her about themselves is kept for
   Stoin's team to follow up (sales_leads.py); the page and the site that sent them go along.
   Ray, 2026-11-18: on a company's own website, data-site names the site: the visitor talks with
   that company's synth and the company gets the lead (site_rooms.py).
   Ray, 2026-11-18: her face covered his footer, so data-position="top-right" puts the button
   under the element named by data-below (the site's header).
   Ray, 2026-11-18 (later): at the top right her face was far too small (40px), and she is the thing
   Stoin sells: 104px on a wide screen, the 76px bottom size below 1200px so she stays clear of
   centred headlines, 56px on a phone.
   Ray, 2026-11-26: top right is the default on every site (more visible, and the synth is what a
   Stoin Site sells); data-position="bottom-right" keeps the old corner. data-below defaults to
   the page's header. */
(function () {
  "use strict";
  var host = document.querySelector('[data-stoin-block="talk-to-lucy"]');
  if (!host || window.__stoinTalk) return;
  // Shown inside the page frame below (the synth took the visitor here): the page around it
  // already has the panel and the call, so no second button.
  try {
    if (window.top !== window.self && window.parent.location.origin === location.origin) return;
  } catch (error) { /* another site framed this page: carry on */ }
  window.__stoinTalk = true;
  var app = (host.getAttribute("data-app") || "https://app.stoin.ai").replace(/\/$/, "");
  var site = host.getAttribute("data-site") || "";
  var topRight = host.getAttribute("data-position") !== "bottom-right";
  var below = host.getAttribute("data-below") || "header";
  var label = host.getAttribute("data-label") || "Talk with Lucy";
  var status = host.getAttribute("data-status") || "Online now";
  var face = host.getAttribute("data-face") || app + "/synths/lucy/idle-01.mp4";
  var still = host.getAttribute("data-still") || app + "/synths/lucy/still.jpg";
  // Ray, 2026-12-09 (Lyra on utopiahomes.com the way Lucy is on stoin.ai): the slim panel, named
  // for the company, with the synth's own face.
  var synthKey = host.getAttribute("data-synth") || "";
  var company = host.getAttribute("data-company") || "";

  var CSS =
    ".st-btn{position:fixed;right:18px;bottom:18px;z-index:2147483000;border:0;border-radius:999px;" +
    "padding:7px 26px 7px 7px;font:600 18px/1.15 system-ui,-apple-system,'Segoe UI',sans-serif;background:#0f5e57;" +
    "color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.3);cursor:pointer;display:flex;align-items:center;gap:14px;" +
    "text-align:left;transition:transform .15s ease,box-shadow .15s ease}" +
    ".st-btn:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(0,0,0,.35)}" +
    ".st-face{position:relative;flex:none;width:76px;height:76px;border-radius:50%;overflow:hidden;" +
    "background:#0b4741;box-shadow:0 0 0 2px rgba(255,255,255,.85)}" +
    ".st-face img,.st-face video{position:absolute;height:134px;width:auto;max-width:none;left:-82px;top:-23px}" +
    ".st-words{display:flex;flex-direction:column;gap:5px}" +
    ".st-words small{font-weight:400;font-size:14px;opacity:.92;display:flex;align-items:center;gap:6px}" +
    ".st-btn i{width:8px;height:8px;border-radius:50%;background:#7ef0c3;box-shadow:0 0 0 3px rgba(126,240,195,.25)}" +
    ".st-panel{position:fixed;right:18px;bottom:18px;z-index:2147483001;width:min(520px,calc(100vw - 36px));" +
    "height:min(760px,calc(100vh - 36px));background:#111;border-radius:16px;overflow:hidden;" +
    "box-shadow:0 16px 48px rgba(0,0,0,.45);display:flex;flex-direction:column}" +
    ".st-bar{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:#0f5e57;" +
    "color:#fff;font:600 13px system-ui,-apple-system,'Segoe UI',sans-serif;gap:10px}" +
    ".st-bar a{color:#fff;font-weight:400;opacity:.9}" +
    ".st-bar button{background:none;border:0;color:#fff;font-size:22px;line-height:1;cursor:pointer}" +
    ".st-panel iframe{flex:1;border:0;width:100%;background:#fff}" +
    ".st-wide{width:min(1100px,calc(100vw - 36px))}" +
    ".st-panel.st-docked{position:absolute;bottom:auto;right:auto;box-shadow:none}" +
    ".st-hero-on .st-btn{opacity:0;pointer-events:none}" +
    ".st-shell{position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147482990;background:#fff}" +
    "html.st-shelled{overflow:hidden}" +
    ".st-chip{position:fixed;left:18px;bottom:18px;z-index:2147483002;display:flex;gap:10px;align-items:center;padding:9px 14px;" +
    "border-radius:999px;background:#0f5e57;color:#fff;font:600 14px system-ui,-apple-system,'Segoe UI',sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)}" +
    ".st-chip button{border:0;background:#fff;color:#0f5e57;border-radius:999px;padding:5px 12px;font:600 13px system-ui,sans-serif;cursor:pointer}" +
    "@media (max-width:600px){.st-panel{inset:0;width:auto;height:auto;border-radius:0}.st-btn{right:12px;bottom:12px;font-size:16px;padding:6px 20px 6px 6px;gap:11px}.st-face{width:60px;height:60px}.st-face img,.st-face video{height:106px;left:-65px;top:-18px}}" +
    ".st-top.st-btn{top:var(--st-top,96px);right:18px;bottom:auto;padding:7px 30px 7px 7px;font-size:21px;gap:16px}" +
    ".st-top .st-face{width:104px;height:104px}.st-top .st-face img,.st-top .st-face video{height:183px;left:-112px;top:-32px}" +
    ".st-top .st-words{gap:6px}.st-top .st-words small{font-size:16px}" +
    ".st-panel.st-top{top:var(--st-top,96px);bottom:auto;height:min(760px,calc(100vh - var(--st-top,96px) - 18px))}" +
    "@media (max-width:1200px){.st-top.st-btn{padding:7px 26px 7px 7px;font-size:18px;gap:14px}.st-top .st-face{width:76px;height:76px}" +
    ".st-top .st-face img,.st-top .st-face video{height:134px;left:-82px;top:-23px}.st-top .st-words{gap:5px}.st-top .st-words small{font-size:14px}}" +
    "@media (max-width:600px){.st-top.st-btn{right:10px;font-size:16px;padding:5px 18px 5px 5px;gap:11px}.st-top .st-face{width:56px;height:56px}" +
    ".st-top .st-face img,.st-top .st-face video{height:99px;left:-60px;top:-17px}.st-top .st-words small{font-size:13px}}" +
    // Phones: the synth bar (Fable's phone review, 2026-12-09; Ray: "I see the synth, and I see the
    // chat window but I don't see the site being navigated"). The panel is a short bar at the bottom
    // (the synth's face, its latest line, the text box) with the site above it; the handle pulls it up
    // to the whole conversation. Only its height changes, so the call never reloads.
    ".st-handle{display:none}" +
    ".st-panel.st-phone{inset:auto 0 0 0;top:auto;width:auto;height:calc(150px + env(safe-area-inset-bottom));border-radius:16px 16px 0 0;" +
    "padding-bottom:env(safe-area-inset-bottom);box-shadow:0 -8px 30px rgba(0,0,0,.35);transition:height .25s ease}" +
    ".st-panel.st-phone.st-up{height:85dvh}" +
    ".st-phone iframe{height:0;min-height:0}" +
    ".st-phone .st-bar{padding:0 8px 0 12px;min-height:28px;font-size:12px}" +
    ".st-phone .st-handle{display:block;flex:1;align-self:stretch;background:none;border:0;cursor:pointer;position:relative}" +
    ".st-phone .st-handle:before{content:'';position:absolute;left:50%;top:50%;width:40px;height:4px;margin:-2px 0 0 -20px;border-radius:2px;background:rgba(255,255,255,.7)}" +
    ".st-phone .st-wide-link,.st-phone:not(.st-up) .st-own{display:none}" +
    "html.st-phone-on body{padding-bottom:var(--st-bar-h,150px)}" +
    "html.st-phone-on .st-shell{height:calc(100% - var(--st-bar-h,150px))}" +
    "html.st-phone-on .st-chip{top:10px;bottom:auto;left:10px}" +
    "html.st-talking{overscroll-behavior-y:contain}";

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  var style = el("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  var button = el("button", "st-btn");
  button.type = "button";
  button.setAttribute("aria-label", label);
  var round = el("span", "st-face");
  var picture = el("img");
  picture.src = still;
  picture.alt = "";
  round.appendChild(picture);
  // Her face moves (a few-second loop, muted), unless the visitor asked for less motion.
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm) {
    var moving = el("video");
    moving.muted = true;
    moving.loop = true;
    moving.autoplay = true;
    moving.playsInline = true;
    moving.setAttribute("playsinline", "");
    moving.setAttribute("aria-hidden", "true");
    moving.preload = "auto";
    moving.src = face;
    round.appendChild(moving);
  }
  var words = el("span", "st-words");
  words.appendChild(el("span", "", label));
  var line = el("small");
  line.appendChild(el("i"));
  line.appendChild(document.createTextNode(status));
  words.appendChild(line);
  button.appendChild(round);
  button.appendChild(words);
  document.body.appendChild(button);
  var panel = null;

  function place() {
    var bar = below ? document.querySelector(below) : null;
    var top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) + 10 : 96;
    document.documentElement.style.setProperty("--st-top", Math.round(top) + "px");
  }

  if (topRight) {
    button.classList.add("st-top");
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
  }

  function talkUrl(full) {
    var query = "page=" + encodeURIComponent(location.href) + "&title=" + encodeURIComponent(document.title || "") +
      "&ref=" + encodeURIComponent(document.referrer || "");
    if (site) query += "&site=" + encodeURIComponent(site);
    if (company) query += "&company=" + encodeURIComponent(company);
    if (synthKey) query += "&synth=" + encodeURIComponent(synthKey);
    var clip = face.indexOf(app + "/synths/") === 0 ? face.slice(app.length) : "";
    if (clip) query += "&face=" + encodeURIComponent(clip);
    // The panel is the slim one (the synth's face, the conversation, a text box and Talk); a tab
    // keeps the full room.
    return app + (full ? "/talk?" : "/talk/panel?") + query;
  }

  // Safari and phones can't keep a meeting going in a panel from another website: they get a tab.
  function needsOwnTab() {
    if (!site) return false;
    // Fable's phone review, 2026-12-09: a new tab on phones and Safari meant the synth could never
    // show the site there. The panel now opens in the page everywhere and offers its own tab only
    // when the browser refuses it (app talk/panel: "Open in its own tab").
    return false;
  }

  var PHONE = window.matchMedia ? window.matchMedia("(max-width:600px), (pointer:coarse) and (max-height:500px)") : null;
  function isPhone() { return !!(PHONE && PHONE.matches); }
  // Above the on-screen keyboard (iOS never resizes the page for it) and the page kept clear of it.
  function fitPhone() {
    if (!panel || !panel.classList.contains("st-phone")) return;
    var view = window.visualViewport;
    panel.style.bottom = view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) + "px" : "0px";
    if (!panel.classList.contains("st-up")) {
      document.documentElement.style.setProperty("--st-bar-h", Math.round(panel.getBoundingClientRect().height) + "px");
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitPhone);
    window.visualViewport.addEventListener("scroll", fitPhone);
  }
  function collapse() {
    if (panel && panel.classList.contains("st-up")) panel.classList.remove("st-up");
  }
  // A scene switched on a phone: the stage, not the bar, is what they should see.
  function stageIntoView() {
    if (!isPhone()) return;
    var box = document.querySelector("[data-lyra-stage], #stage");
    if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function close() {
    var dock = document.querySelector("[data-stoin-dock].is-talking");
    if (dock) dock.classList.remove("is-talking");
    if (panel) panel.remove();
    panel = null;
    button.hidden = false;
    document.documentElement.classList.remove("st-phone-on", "st-talking");
    // The call is over: the page the synth took them to becomes the real page.
    if (shell) {
      var at = "";
      try { at = shell.contentWindow.location.href; } catch (error) { at = ""; }
      if (at) location.replace(at); else closeShell();
    }
  }

  // Ray, 2026-12-09: "the synth can only go to the things on the card, not the full site". The
  // synth can take the visitor to any page of this site (its room sends a path from the site's own
  // list; app lib/site-stage.ts). Leaving the page would close the panel and end the call, so the
  // page we're on stays, and the new page shows over it in a frame of this same site; the panel
  // stays on top, the address bar follows, Back works, and their own clicks in there keep the
  // call too. Fable's review, same day: one way that works on every site, with no per-page setup.
  var shell = null, chip = null, homeUrl = "", homeTitle = "", wasDocked = false;
  var PATH = /^\/[A-Za-z0-9\/_.~-]{0,200}$/;

  function synthName() {
    return label.replace(/^Talk with /, "") || "Lucy";
  }

  function float() {
    if (!panel || !panel.classList.contains("st-docked")) return;
    wasDocked = true;
    panel.classList.remove("st-docked");
    panel.removeAttribute("style");
    panel.classList.add("st-top");
    var dock = document.querySelector("[data-stoin-dock].is-talking");
    if (dock) dock.classList.remove("is-talking");
  }

  function redock() {
    var dock = document.querySelector("[data-stoin-dock]");
    if (!panel || !wasDocked || !dock) return;
    panel.classList.remove("st-top");
    panel.classList.add("st-docked");
    dock.classList.add("is-talking");
    placeDocked();
  }

  function showChip(title) {
    if (!chip) {
      chip = el("div", "st-chip");
      chip.setAttribute("role", "status");
      document.body.appendChild(chip);
    }
    chip.textContent = "";
    chip.appendChild(el("span", "", synthName() + " took you to " + title));
    var back = el("button", "", "Back");
    back.type = "button";
    back.addEventListener("click", function () { closeShell(); });
    chip.appendChild(back);
  }

  function closeShell(fromHistory) {
    if (!shell) return;
    shell.remove();
    shell = null;
    if (chip) chip.remove();
    chip = null;
    document.documentElement.classList.remove("st-shelled");
    document.title = homeTitle;
    if (!fromHistory) history.replaceState(null, "", homeUrl);
    tellPanel(new URL(homeUrl).pathname);
    redock();
  }

  function shellLoaded() {
    var inner;
    try { inner = shell.contentWindow; inner.location.href; } catch (error) { return; }
    var path = inner.location.pathname + inner.location.search + inner.location.hash;
    if (path !== location.pathname + location.search + location.hash) history.replaceState({ stoinShell: path }, "", path);
    document.title = inner.document.title;
    // Pull-to-refresh in the frame would reload nothing useful; on the page it would end the call.
    inner.document.documentElement.style.overscrollBehaviorY = "contain";
    showChip(inner.document.title.split(/ [|·—–-] |: /)[0] || path);
    tellPanel(inner.location.pathname);
    if (wanted) {
      var heading = wanted;
      wanted = "";
      setTimeout(function () { scrollToSection(inner.document, heading); }, 300);
    }
    // Links off this site open in a tab, and "_top" links stay in the frame, so the call goes on.
    inner.document.addEventListener("click", function (event) {
      var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!link || event.defaultPrevented) return;
      // A "Talk to Lucy" button on that page: the call is already open beside it.
      if (link.hasAttribute("data-talk-lucy")) return event.preventDefault();
      var to = new URL(link.href, inner.location.href);
      if (to.origin !== location.origin) {
        event.preventDefault();
        window.open(to.href, "_blank", "noopener");
      } else if (link.target === "_top" || link.target === "_parent") {
        event.preventDefault();
        inner.location.href = to.href;
      }
    }, true);
  }

  // The page the visitor is on, for the synth (app lib/site-stage.ts sitePageFrom): so it can answer
  // from that page and doesn't offer it again (Ray's chat log, 2026-12-09).
  function tellPanel(path) {
    var frame = panel && panel.querySelector("iframe");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "stoin:page", path: path }, new URL(app).origin);
  }

  // Ray, 2026-12-09: "can a synth scroll down a page?" The synth names a part of the page by its
  // heading; the page scrolls there and lights it up for a moment.
  var wanted = "";
  function plainWords(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9%$]+/g, " ").trim();
  }
  function scrollToSection(doc, heading) {
    var want = plainWords(heading);
    if (!doc || !want) return;
    var found = null, near = null;
    // Headings first: on a house page "Bedrooms" is both a section and a small fact label (a dt)
    // near the top, and the section is what they mean (Utopia preview, 2026-12-09).
    var kinds = ["h1,h2,h3,h4", "summary,dt,th"];
    for (var k = 0; k < kinds.length && !found; k++) {
      var all = doc.querySelectorAll(kinds[k]);
      for (var i = 0; i < all.length && !found; i++) {
        var have = plainWords(all[i].textContent);
        if (!have) continue;
        if (have === want) found = all[i];
        else if (!near && (have.indexOf(want) !== -1 || want.indexOf(have) !== -1)) near = all[i];
      }
    }
    var target = found || near;
    if (!target) return;
    var box = target.closest("section,article,details,tr") || target;
    // Clear of the site's sticky header; checked again once the page has settled (images and
    // the page's own scripts move things after load: on the preview the first scroll was lost).
    var win = doc.defaultView;
    function go(how) {
      win.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + win.scrollY - 90), behavior: how });
    }
    go("smooth");
    // "instant", not "auto": this site sets scroll-behavior: smooth on the page, which "auto"
    // follows, so the correction crawled; and a second look, because photos above it load late
    // and move it again (found on the Utopia preview, 2026-12-09).
    function settle() {
      var top = target.getBoundingClientRect().top;
      if (top < 0 || top > win.innerHeight / 2) go("instant");
    }
    setTimeout(settle, 1400);
    setTimeout(settle, 3200);
    if (!doc.getElementById("st-lit-style")) {
      var style = doc.createElement("style");
      style.id = "st-lit-style";
      style.textContent = ".st-lit{outline:3px solid #7ef0c3;outline-offset:6px;border-radius:8px;transition:outline-color 1.2s ease}" +
        ".st-lit-off{outline-color:transparent}";
      doc.head.appendChild(style);
    }
    box.classList.add("st-lit");
    setTimeout(function () { box.classList.add("st-lit-off"); }, 3500);
    setTimeout(function () { box.classList.remove("st-lit", "st-lit-off"); }, 5000);
  }

  function showPage(path, section) {
    // On a phone the panel covers the whole screen: nothing to show beside it.
    if (!panel || !PATH.test(path) || path.indexOf("//") === 0) return;
    var to = new URL(path, location.origin);
    if (to.origin !== location.origin) return;
    var here = shell ? (function () { try { return shell.contentWindow.location.pathname; } catch (error) { return ""; } })() : location.pathname;
    if (to.pathname === here) return section ? scrollToSection(shell ? shell.contentDocument : document, section) : undefined;
    if (shell && homeUrl && to.pathname === new URL(homeUrl).pathname) {
      closeShell();
      if (section) scrollToSection(document, section);
      return;
    }
    wanted = section || "";
    var fresh = !shell;
    if (!shell) {
      homeUrl = location.href;
      homeTitle = document.title;
      float();
      shell = el("iframe", "st-shell");
      shell.title = "Page " + synthName() + " is showing";
      shell.addEventListener("load", shellLoaded);
      document.body.appendChild(shell);
      document.documentElement.classList.add("st-shelled");
    }
    // A later move replaces the frame's page, so Back is one step per move (Fable's review).
    if (fresh) shell.src = to.pathname;
    else { try { shell.contentWindow.location.replace(to.pathname); } catch (error) { shell.src = to.pathname; } }
    history.pushState({ stoinShell: to.pathname }, "", to.pathname);
  }

  // For checking the frame in a browser before a synth sends a move: only with ?stoin-test=1.
  if (/[?&]stoin-test=1(&|$)/.test(location.search)) { window.__stoinShowPage = showPage; window.__stoinSection = function (heading) { scrollToSection(shell ? shell.contentDocument : document, heading); }; }

  window.addEventListener("popstate", function (event) {
    if (shell && !(event.state && event.state.stoinShell)) closeShell(true);
  });


  // A card on the page holds the panel ([data-stoin-dock]; Ray, 2026-12-09), but the panel lives on the page
  // itself, laid over the card: moving it later would reload it and end the call.
  function placeDocked() {
    var dock = document.querySelector("[data-stoin-dock]");
    if (!panel || !dock || !panel.classList.contains("st-docked")) return;
    var box = dock.getBoundingClientRect();
    panel.style.top = box.top + window.scrollY + "px";
    panel.style.left = box.left + window.scrollX + "px";
    panel.style.width = box.width + "px";
    panel.style.height = box.height + "px";
    panel.style.borderRadius = getComputedStyle(dock).borderRadius;
  }
  window.addEventListener("resize", placeDocked);

  function open() {
    if (panel) return;
    if (needsOwnTab()) {
      window.open(talkUrl(true), "_blank", "noopener");
      return;
    }
    panel = el("div", "st-panel");
    // A page with a [data-stoin-dock] element (the homepage's Lyra card) holds the panel in that
    // card, so the stage beside her stays in view while she talks.
    var dock = document.querySelector("[data-stoin-dock]");
    var docked = dock && window.innerWidth > 900;
    if (docked) {
      panel.classList.add("st-docked");
      dock.classList.add("is-talking");
    } else if (isPhone()) {
      panel.classList.add("st-phone");
      document.documentElement.classList.add("st-phone-on");
    } else if (topRight) panel.classList.add("st-top");
    document.documentElement.classList.add("st-talking");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", label);
    var bar = el("div", "st-bar");
    bar.appendChild(el("span", "", label));
    var handle = el("button", "st-handle");
    handle.type = "button";
    handle.setAttribute("aria-label", "Show the whole conversation");
    handle.addEventListener("click", function () {
      var up = panel.classList.toggle("st-up");
      handle.setAttribute("aria-label", up ? "Make the conversation smaller" : "Show the whole conversation");
      fitPhone();
    });
    bar.appendChild(handle);
    var tools = el("span");
    var signin = el("a", "", "Sign in");
    signin.href = app + "/studio/organizer";
    signin.target = "_blank";
    signin.rel = "noopener";
    signin.title = "Have an account? Sign in, then press " + label + " again and " + synthName() + " will know your account";
    var wide = el("a", "st-wide-link", "Bigger");
    wide.href = "#";
    wide.addEventListener("click", function (event) {
      event.preventDefault();
      panel.classList.toggle("st-wide");
      wide.textContent = panel.classList.contains("st-wide") ? "Smaller" : "Bigger";
    });
    var own = el("a", "st-own", "Own tab");
    own.href = talkUrl(true);
    own.target = "_blank";
    own.rel = "noopener";
    own.addEventListener("click", close);
    var x = el("button", "", "\u00d7");
    x.type = "button";
    x.setAttribute("aria-label", "Close and leave the meeting");
    x.addEventListener("click", close);
    if (!site) {
      tools.appendChild(signin);
      tools.appendChild(document.createTextNode("  "));
    }
    if (!docked) {
      tools.appendChild(wide);
      tools.appendChild(document.createTextNode("  "));
    }
    tools.appendChild(own);
    tools.appendChild(document.createTextNode("  "));
    tools.appendChild(x);
    bar.appendChild(tools);
    var frame = el("iframe");
    frame.src = talkUrl();
    frame.title = label;
    frame.allow = "microphone; camera; display-capture; autoplay; fullscreen; clipboard-write";
    panel.appendChild(bar);
    panel.appendChild(frame);
    document.body.appendChild(panel);
    placeDocked();
    fitPhone();
    button.hidden = true;
  }

  // Ray, 2026-12-09 (Stoin part 3): the synth can switch a stage beside its panel (on this site,
  // lyra-stage.js: our homes, one home, a stay with its live price). Its room (Stoin app,
  // lib/site-stage.ts) posts {type: "stoin:stage", v: 1, view, item, arrival, departure, guests};
  // only from the app's own origin, only from our panel's frame, only one of the page's own scenes.
  // A page without a stage (window.StoinStage) ignores it.
  window.addEventListener("message", function (event) {
    var frame = document.querySelector(".st-panel iframe");
    if (event.origin !== new URL(app).origin || !frame || event.source !== frame.contentWindow) return;
    var data = event.data || {};
    if (data.type !== "stoin:stage" || data.v !== 1) return;
    collapse();
    var section = typeof data.section === "string" ? data.section.slice(0, 120) : "";
    if (typeof data.page === "string") return showPage(data.page, section);
    if (typeof data.view !== "string") {
      if (section) scrollToSection(shell ? shell.contentDocument : document, section);
      return;
    }
    var stage = window.StoinStage;
    if (!stage || !stage.topics || stage.topics.indexOf(data.view) === -1) return;
    // A scene of this page: back to it first if the synth had taken them elsewhere.
    closeShell();
    setTimeout(stageIntoView, 60);
    var day = /^\d{4}-\d{2}-\d{2}$/;
    stage.show(data.view, {
      by: "synth",
      details: {
        item: typeof data.item === "string" && /^[a-z0-9-]{1,64}$/.test(data.item) ? data.item : "",
        arrival: day.test(data.arrival) ? data.arrival : "",
        departure: day.test(data.departure) ? data.departure : "",
        guests: Number.isInteger(data.guests) && data.guests > 0 && data.guests < 100 ? data.guests : 0,
      },
    });
  });

  button.addEventListener("click", open);
  // Any "Talk with ..." link on the page ([data-talk-lucy], e.g. the homepage card's button).
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("[data-talk-lucy]") : null;
    if (!link) return;
    event.preventDefault();
    open();
  });
  var card = document.querySelector("[data-stoin-dock]");
  if (card && "IntersectionObserver" in window) {
    new IntersectionObserver(function (seen) {
      document.documentElement.classList.toggle("st-hero-on", seen[0].isIntersecting);
    }, { threshold: 0.25 }).observe(card);
  }
})();
