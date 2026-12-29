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
   Ray, 2026-12-18 ("Update the box on all six sites too ... There has to be a way around that"):
   documents and pictures the site links to open beside the conversation (a PDF at the page the
   synth names; Word, Excel and PowerPoint from the PDF copy Stoin keeps, which a browser can show
   where it would download the file itself; pictures from the site), with a note to open one on a
   phone; the frame gets its address before it joins the page (the "took you to" note was lost);
   a fresh frame after a document; and a site that refuses frames goes to the page for real. Kept
   in step with app.stoin.ai/embed/talk.js (the one-line install's copy). */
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
  var topRight = host.getAttribute("data-position") === "top-right";
  var below = host.getAttribute("data-below") || "";
  // A site owner asked on 15 Dec 2026 to resize the synth's box, and nothing could. data-size "small"
  // or "large" sizes the button and the box it opens; a visitor can still drag the open box's corner.
  // Set as properties, like the colours: the CSS text must stay the one the site allows.
  var size = { small: { scale: "0.72", width: 400, height: 580 }, large: { scale: "1.2", width: 640, height: 900 } }[host.getAttribute("data-size")];
  var label = host.getAttribute("data-label") || "Talk with Lucy";
  var status = host.getAttribute("data-status") || "Online now";
  var face = host.getAttribute("data-face") || app + "/synths/lucy/idle-01.mp4";
  var still = host.getAttribute("data-still") || app + "/synths/lucy/still.jpg";
  // Ray, 2026-11-30: her button takes the site's main colour (data-color), so it belongs to the site,
  // with dark words on a light colour. Stoin's green without one.
  var given = host.getAttribute("data-color") || "";
  var fill = /^#[0-9a-f]{6}$/i.test(given) ? given : "#0f5e57";
  var rgb = [1, 3, 5].map(function (at) { return parseInt(fill.slice(at, at + 2), 16) / 255; });
  var ink = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] > 0.6 ? "#111" : "#fff";
  // Set as properties, not in the CSS text: the site allows only that exact text (astro.config.mjs).
  document.documentElement.style.setProperty("--st-fill", fill);
  document.documentElement.style.setProperty("--st-ink", ink);
  // Ray, 2026-12-10: a company's own site gets the integrated synth too (the slim panel stoin.ai
  // has: face, conversation, text box, Talk, and the site shown beside her as she moves through it).
  // data-synth names who it is (lyra), data-company the name she gives the business.
  var synthKey = host.getAttribute("data-synth") || "";
  var company = host.getAttribute("data-company") || "";
  var slim = host.getAttribute("data-room") !== "full";

  var CSS =
    ".st-btn{position:fixed;right:18px;bottom:18px;z-index:2147483000;border:0;border-radius:999px;" +
    "padding:7px 26px 7px 7px;font:600 18px/1.15 system-ui,-apple-system,'Segoe UI',sans-serif;background:var(--st-fill,#0f5e57);" +
    "color:var(--st-ink,#fff);box-shadow:0 6px 24px rgba(0,0,0,.3);cursor:pointer;display:flex;align-items:center;gap:14px;" +
    "text-align:left;transition:transform .15s ease,box-shadow .15s ease}" +
    ".st-btn:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(0,0,0,.35)}" +
    ".st-face{position:relative;flex:none;width:76px;height:76px;border-radius:50%;overflow:hidden;" +
    "background:var(--st-fill,#0f5e57);box-shadow:0 0 0 2px rgba(255,255,255,.85)}" +
    ".st-face img,.st-face video{position:absolute;height:134px;width:auto;max-width:none;left:-82px;top:-23px}" +
    ".st-words{display:flex;flex-direction:column;gap:5px}" +
    ".st-words small{font-weight:400;font-size:14px;opacity:.92;display:flex;align-items:center;gap:6px}" +
    ".st-btn i{width:8px;height:8px;border-radius:50%;background:#7ef0c3;box-shadow:0 0 0 3px rgba(126,240,195,.25)}" +
    ".st-panel{position:fixed;right:18px;bottom:18px;z-index:2147483001;width:min(520px,calc(100vw - 36px));" +
    "height:min(760px,calc(100vh - 36px));background:#111;border-radius:16px;overflow:hidden;" +
    "box-shadow:0 16px 48px rgba(0,0,0,.45);display:flex;flex-direction:column}" +
    ".st-bar{display:flex;justify-content:space-between;align-items:center;padding:8px 12px;background:var(--st-fill,#0f5e57);" +
    "color:var(--st-ink,#fff);font:600 13px system-ui,-apple-system,'Segoe UI',sans-serif;gap:10px}" +
    ".st-bar a{color:var(--st-ink,#fff);font-weight:400;opacity:.9}" +
    ".st-bar button{background:none;border:0;color:var(--st-ink,#fff);font-size:22px;line-height:1;cursor:pointer}" +
    ".st-panel iframe{flex:1;border:0;width:100%;background:#fff}" +
    ".st-wide{width:min(1100px,calc(100vw - 36px))}" +
    ".st-panel.st-docked{position:absolute;bottom:auto;right:auto;box-shadow:none}" +
    ".st-shell{position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147482990;background:#fff}" +
    "html.st-shelled{overflow:hidden}" +
    ".st-chip{position:fixed;left:18px;bottom:18px;z-index:2147483002;display:flex;gap:10px;align-items:center;padding:9px 14px;" +
    "border-radius:999px;background:var(--st-fill,#0f5e57);color:var(--st-ink,#fff);font:600 14px system-ui,-apple-system,'Segoe UI',sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.3)}" +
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
    "html.st-talking{overscroll-behavior-y:contain}" +
    // Ray, 2026-12-18: the box moves (drag its bar), resizes (its corner) and minimizes to a pill while
    // the synth keeps talking. The call's frame stays in the page, 1px tall, never hidden or moved:
    // either would reload it and end the call.
    // Its button stays hidden while the box is open (display:flex beat [hidden]; the box used to
    // sit over it, so it never showed until the box could move).
    ".st-btn[hidden]{display:none}" +
    ".st-bar.st-drag{cursor:move;touch-action:none;user-select:none}" +
    ".st-grip{position:absolute;right:0;bottom:0;width:18px;height:18px;cursor:nwse-resize;touch-action:none;z-index:2;" +
    "background:linear-gradient(135deg,transparent 50%,rgba(255,255,255,.55) 50%,rgba(255,255,255,.55) 60%,transparent 60%,transparent 70%,rgba(255,255,255,.55) 70%,rgba(255,255,255,.55) 80%,transparent 80%)}" +
    ".st-panel.st-min{height:auto!important;width:min(320px,calc(100vw - 36px))!important;border-radius:999px}" +
    ".st-min iframe{flex:0 0 1px;height:1px;min-height:0;opacity:0;pointer-events:none}" +
    ".st-min .st-grip,.st-min .st-wide-link,.st-min .st-own{display:none}" +
    ".st-min .st-bar{padding:10px 16px}" +
    "html.st-dragging,html.st-dragging *{user-select:none}" +
    "html.st-dragging .st-panel iframe,html.st-dragging .st-shell{pointer-events:none}";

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
  if (size) {
    button.style.scale = size.scale;
    button.style.transformOrigin = topRight ? "top right" : "bottom right";
  }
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

  // Ray, 2026-12-18: "the box reading its synth from Stoin". The site's synth and look are its
  // settings at Stoin, which the owner picks on Your synth; the tag's data-* are only what shows
  // until Stoin answers. A resting synth (no credit, the month's limit, or paused) takes its button
  // away (backend demo_api site-status, as embed/talk.js does).
  if (site && window.fetch) {
    fetch(app + "/api/studio/demo-rooms/site-status?site=" + encodeURIComponent(site))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (answer) {
        if (!answer) return;
        if (answer.open === false && !panel) { button.hidden = true; return; }
        var name = String(answer.synth || "");
        if (/^[A-Z][A-Za-z' .-]{0,23}$/.test(name) && name !== label.replace(/^Talk with /, "")) {
          label = "Talk with " + name;
          button.setAttribute("aria-label", label);
          if (words.firstChild) words.firstChild.textContent = label;
        }
        if (answer.key) synthKey = String(answer.key);
        var clip = String(answer.clip || ""), shot = String(answer.still || "");
        var ours = function (url) { try { return new URL(url).origin === new URL(app).origin; } catch (error) { return false; } };
        if (ours(clip) && clip !== face) { face = clip; if (moving) moving.src = clip; }
        if (ours(shot) && shot !== still) { still = shot; picture.src = shot; }
      })
      .catch(function () {});
  }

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
    if (site) {
      query += "&site=" + encodeURIComponent(site) + "&says=where";
      if (company) query += "&company=" + encodeURIComponent(company);
      if (synthKey) query += "&synth=" + encodeURIComponent(synthKey);
      // The site's own name for its synth ("Talk with Sophie"), shown in the panel (app panel-client).
      var shown = label.replace(/^Talk with /, "");
      if (shown !== label) query += "&name=" + encodeURIComponent(shown);
      // The panel shows the synth's looping clip until she arrives (only the app's own clips).
      var clip = "";
      try { clip = new URL(face, app).pathname; } catch (error) { clip = ""; }
      if (/^\/synths\/[a-z0-9-]+\/idle-01\.mp4$/.test(clip)) query += "&face=" + encodeURIComponent(clip);
      var lang = document.documentElement.getAttribute("lang");
      if (lang) query += "&lang=" + encodeURIComponent(lang);
    }
    // Ray, 2026-12-09: the synth and look picked on stoin.ai's homepage answer (window.StoinSynth,
    // set by its synth slider), not always Lucy.
    var pick = !site && window.StoinSynth;
    if (pick) query += "&synth=" + encodeURIComponent(pick.key) + "&look=" + encodeURIComponent(pick.look) +
      (pick.clip ? "&face=" + encodeURIComponent(pick.clip) : "");
    // Ray, 2026-12-09 ("Do part 2"): on stoin.ai the panel is the slim one (the synth's face, the
    // conversation, a text box and Talk; app /talk/panel). A tab, and a company's own site, keep
    // the full meeting room.
    // On a phone the face is small in the bar: the looping clip, not the live face (Ray, 2026-12-10).
    if (!full && isPhone()) query += "&phone=1";
    return app + ((site && !slim) || full ? "/talk?" : "/talk/panel?") + query;
  }

  // Safari and phones can't keep a meeting going in a panel from another website: they get a tab.
  // Ray, 2026-12-09: on a preview address the panel opened blank, because the app lets only listed
  // sites hold Lucy in a frame. Then: "Just let preview addresses do it. I don't want a new tab." So
  // previews get one fixed address the app allows (stoin-preview.vercel.app, set with vercel alias);
  // only other hosts (a raw preview URL, localhost) still open her in a tab rather than a blank panel.
  function needsOwnTab() {
    if (!site) return !/^((www\.)?stoin\.ai|stoin-preview\.vercel\.app)$/.test(location.hostname);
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

  // Ray, 2026-12-28 ("the synth can automatically fill out a contact form at the end of the call"):
  // the close button tells the panel first. If they talked and left no details, it answers
  // "stoin:stay" and shows its details card, filled in; "stoin:leave" when it's done. No answer (an
  // older panel, or one still loading) closes as before, and a second press always closes.
  var leaving = 0;
  function leave() {
    var frame = panel && panel.querySelector("iframe");
    if (leaving || !frame || !frame.contentWindow) return close();
    frame.contentWindow.postMessage({ type: "stoin:leaving" }, new URL(app).origin);
    leaving = setTimeout(close, 700);
  }
  function pullUp() {
    if (!panel) return;
    if (panel.classList.contains("st-phone")) { panel.classList.add("st-up"); fitPhone(); }
    if (panel.classList.contains("st-min")) minimize(false, panel.querySelector(".st-mini"));
  }

  function close() {
    clearTimeout(leaving);
    leaving = 0;
    talking(false);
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
  var shell = null, chip = null, homeUrl = "", homeTitle = "", wasDocked = false, shellWanted = "";
  var PATH = /^\/[A-Za-z0-9\/_.~-]{0,200}$/;

  function synthName() {
    if (!site && window.StoinSynth) return window.StoinSynth.name;
    var named = panel && panel.getAttribute("aria-label");
    return named ? named.replace(/^Talk with /, "") : "Lucy";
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
    shellDoc = false;
    if (chip) chip.remove();
    chip = null;
    document.documentElement.classList.remove("st-shelled");
    document.title = homeTitle;
    if (!fromHistory) history.replaceState(null, "", homeUrl);
    tellPanel(new URL(homeUrl).pathname);
    redock();
  }

  function shellLoaded() {
    if (shellDoc) return;
    var inner;
    try { inner = shell.contentWindow; inner.location.href; } catch (error) {
      // The site refused to show its own page in a frame (some WordPress security settings do):
      // go there for real; this tab remembers the call and the panel rejoins it on that page.
      // Checked again a moment later: a document's late load (Stoin's copy, another origin) can
      // land just after a page move started, and the page then loads fine.
      var asked = shellWanted;
      if (asked) {
        setTimeout(function () {
          if (!shell || shellWanted !== asked) return;
          try { shell.contentWindow.location.href; return; } catch (stillRefused) { /* refused */ }
          shellWanted = "";
          location.assign(asked);
        }, 2500);
      }
      return;
    }
    shellWanted = "";
    var path = inner.location.pathname + inner.location.search + inner.location.hash;
    if (path !== location.pathname + location.search + location.hash) history.replaceState({ stoinShell: path }, "", path);
    document.title = inner.document.title;
    // Pull-to-refresh in the frame would reload nothing useful; on the page it would end the call.
    inner.document.documentElement.style.overscrollBehaviorY = "contain";
    if (bySynth) showChip(inner.document.title.split(/ [|·—–-] |: /)[0] || path);
    else if (chip) { chip.remove(); chip = null; }
    bySynth = false;
    tellPanel(inner.location.pathname);
    if (wanted) {
      var heading = wanted;
      wanted = "";
      setTimeout(function () { scrollToSection(inner.document, heading); }, 300);
    }
    inner.document.addEventListener("click", wentOn, true);
    inner.document.addEventListener("submit", wentOn, true);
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

  var bySynth = false;
  function showPage(path, section) {
    // On a phone the panel covers the whole screen: nothing to show beside it.
    if (!panel || !PATH.test(path) || path.indexOf("//") === 0) return;
    var to = new URL(path, location.origin);
    if (to.origin !== location.origin) return;
    if (DOC.test(to.pathname)) return openDocument(to.pathname, section);
    bySynth = true;
    goTo(to, section);
  }

  // Ray, 2026-12-18 ("Can it also open documents and other files ... Yes, build it"): a document
  // the site links to opens beside the conversation at the page the synth named ("page 3: ...").
  // A PDF comes from the site itself; Word, Excel and PowerPoint from the PDF copy Stoin keeps
  // (backend site_documents.py). On a phone the panel fills the screen, so a note offers to open
  // it in its own tab (a tab the synth opened by itself would be blocked).
  // A picture on the site (a menu or a flyer the synth read; backend site_images.py) opens the
  // same way, from the site itself.
  var DOC = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|webp)$/i, shellDoc = false;
  function docUrl(path) {
    return /\.(pdf|jpe?g|png|webp)$/i.test(path) ? location.origin + path
      : app + "/api/studio/public/site-doc/" + encodeURIComponent(site) + "?path=" + encodeURIComponent(path);
  }
  function openDocument(path, section) {
    var page = /\.(jpe?g|png|webp)$/i.test(path) ? null : /^page (\d{1,4})\b/i.exec(section || "");
    var url = docUrl(path) + (page ? "#page=" + page[1] : "");
    var name = decodeURIComponent(path.split("/").pop()).replace(DOC, "").replace(/[-_]+/g, " ");
    if (isPhone()) {
      if (!chip) { chip = el("div", "st-chip"); chip.setAttribute("role", "status"); document.body.appendChild(chip); }
      chip.textContent = "";
      chip.appendChild(el("span", "", name));
      var see = el("a", "", "Open");
      see.href = url; see.target = "_blank"; see.rel = "noopener";
      see.style.cssText = "background:#fff;color:#0f5e57;border-radius:999px;padding:5px 12px;font:600 13px system-ui,sans-serif;text-decoration:none";
      see.addEventListener("click", function () { if (chip) { chip.remove(); chip = null; } });
      chip.appendChild(see);
      return;
    }
    if (!shell) {
      homeUrl = location.href;
      homeTitle = document.title;
      float();
      shell = el("iframe", "st-shell");
      shell.title = name;
      shell.src = url;
      shell.addEventListener("load", shellLoaded);
      document.body.appendChild(shell);
      document.documentElement.classList.add("st-shelled");
    } else {
      try { shell.contentWindow.location.replace(url); } catch (error) { shell.src = url; }
    }
    shellDoc = true;
    shellWanted = "";
    showChip(name);
    // Back closes it, as it does a page the synth showed.
    history.pushState({ stoinShell: "document" }, "", location.href);
  }

  // A page of this site shown in the frame, the call staying on top: the synth's moves, and since
  // Ray's 2026-12-18 call with Dan ("if you click around while she's talking ... it drops, not
  // stops") the visitor's own clicks too. Its ?query and #part go along (Fable's review).
  function goTo(to, section) {
    var rel = to.pathname + to.search + to.hash;
    var here = shell ? (function () { try { return shell.contentWindow.location.pathname + shell.contentWindow.location.search; } catch (error) { return ""; } })() : location.pathname + location.search;
    if (to.pathname + to.search === here) {
      bySynth = false;
      var doc = shell ? shell.contentDocument : document;
      if (section) return scrollToSection(doc, section);
      if (to.hash && doc) { var spot = doc.getElementById(decodeURIComponent(to.hash.slice(1))); if (spot) spot.scrollIntoView({ behavior: "smooth" }); }
      return;
    }
    var home = homeUrl ? new URL(homeUrl) : null;
    if (shell && home && to.pathname + to.search === home.pathname + home.search) {
      closeShell();
      if (section) scrollToSection(document, section);
      return;
    }
    wanted = section || "";
    shellWanted = rel;
    // After a document (Stoin's copy is another origin), a fresh frame: the old one's late load
    // and a move made through the other origin's window both went wrong (found on WordPress).
    var keepHome = !!shell;
    if (shell && shellDoc) { shell.remove(); shell = null; }
    shellDoc = false;
    var fresh = !shell;
    if (!shell) {
      if (!keepHome) {
        homeUrl = location.href;
        homeTitle = document.title;
        float();
      }
      shell = el("iframe", "st-shell");
      shell.title = "Page " + synthName() + " is showing";
      // Its address before it joins the page: a frame added without one loads a blank page
      // first, and that load used up the "took you to" note (found testing on WordPress).
      shell.src = rel;
      shell.addEventListener("load", shellLoaded);
      document.body.appendChild(shell);
      document.documentElement.classList.add("st-shelled");
    }
    // A later move replaces the frame's page, so Back is one step per move (Fable's review).
    if (!fresh) { try { shell.contentWindow.location.replace(rel); } catch (error) { shell.src = rel; } }
    history.pushState({ stoinShell: rel }, "", rel);
  }

  // Ray, 2026-12-29 (goals for every website): a visitor who presses a link that books, buys or
  // calls while talking with the synth took the step the site is for. The panel is told of links
  // that leave the site, call or write, or whose address looks like booking; never what was typed.
  function wentOn(event) {
    if (!panel || !site) return;
    var from = event.target;
    var on = from && from.closest ? from.closest(event.type === "submit" ? "form[action]" : "a[href]") : null;
    if (!on || panel.contains(on)) return;
    var to;
    try { to = new URL(on.getAttribute(event.type === "submit" ? "action" : "href"), on.baseURI); } catch (error) { return; }
    var web = /^https?:$/.test(to.protocol);
    if (!web && !/^(tel|mailto|sms):$/.test(to.protocol)) return;
    if (web && to.origin === location.origin && !/book|reserv|order|checkout|cart|appointment|schedule/i.test(to.pathname)) return;
    var frame = panel.querySelector("iframe");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "stoin:went", to: web ? to.origin + to.pathname : to.protocol }, new URL(app).origin);
  }
  document.addEventListener("click", wentOn, true);
  document.addEventListener("submit", wentOn, true);

  // While she's on the call, a plain click on a link of this site opens that page in the frame
  // instead of leaving this one (which hung up). The site's own scripts go first (bubble phase: a
  // link they handle is left alone); new-tab clicks, downloads and pages that must really load
  // (signing in, checkout, the investor portal, data-stoin-leave) go as usual, and if that ends the
  // call the panel rejoins it on the next page. Links to other websites open in a new tab.
  var MUST_LEAVE = /\/(sign-?in|log-?in|log-?out|checkout|cart|owner|private|investorportal)(\/|$)/i;
  document.addEventListener("click", function (event) {
    if (!panel || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link || panel.contains(link) || link.hasAttribute("download") || link.hasAttribute("data-stoin-leave")) return;
    if (link.hasAttribute("data-talk-lucy")) return;
    var target = (link.getAttribute("target") || "").toLowerCase();
    if (target && target !== "_self" && target !== "_top" && target !== "_parent") return;
    var to;
    try { to = new URL(link.href, location.href); } catch (error) { return; }
    if (!/^https?:$/.test(to.protocol)) return;
    if (to.origin !== location.origin) {
      event.preventDefault();
      window.open(to.href, "_blank", "noopener");
      return;
    }
    if (MUST_LEAVE.test(to.pathname)) return;
    if (DOC.test(to.pathname)) {
      // Office files download (that doesn't leave the page); a phone has its own viewer. A site's
      // own lightbox handles its picture links first (event.defaultPrevented, above).
      if (/\.(docx?|xlsx?|pptx?)$/i.test(to.pathname) || isPhone()) return;
      event.preventDefault();
      return openDocument(to.pathname, "");
    }
    if (to.pathname === location.pathname && to.search === location.search && to.hash) return; // a part of this page
    event.preventDefault();
    goTo(to, "");
  });

  // ---- one conversation across reloads (Ray, 2026-12-18) -------------------------------------
  // A reload, Back past the first page or a typed address still loads a new page. This tab
  // remembers that a call was on; the next page of this site opens the panel again and it rejoins
  // the same call (app panel-client.tsx, resume=1), so it stays one conversation and one charge.
  var TALKING = "stoin-talking", BOX = "stoin-box", FRESH_MS = 105000;
  var talkTimer = 0;
  function talking(on) {
    try {
      if (on) sessionStorage.setItem(TALKING, String(Date.now()));
      else { sessionStorage.removeItem(TALKING); sessionStorage.removeItem(BOX); }
    } catch (error) { /* private mode */ }
    clearInterval(talkTimer);
    talkTimer = on ? setInterval(function () { talking(true); }, 15000) : 0;
  }
  window.addEventListener("pagehide", function () { if (panel) { try { sessionStorage.setItem(TALKING, String(Date.now())); } catch (error) { /* private mode */ } } });
  function wasTalking() {
    try { return Date.now() - Number(sessionStorage.getItem(TALKING) || 0) < FRESH_MS; } catch (error) { return false; }
  }

  // ---- the box: drag, resize, minimize (Ray, 2026-12-18) --------------------------------------
  // Not on a phone (its bar already has small and large) or in the homepage card. Where it was
  // put is kept for this tab, so the next page has it in the same place.
  function movable() {
    return panel && !panel.classList.contains("st-phone") && !panel.classList.contains("st-docked");
  }
  function saveBox() {
    if (!movable()) return;
    var box = { min: panel.classList.contains("st-min") };
    if (panel.style.left) {
      box.left = parseInt(panel.style.left, 10); box.top = parseInt(panel.style.top, 10);
      box.width = parseInt(panel.style.width, 10) || 0; box.height = parseInt(panel.style.height, 10) || 0;
    }
    try { sessionStorage.setItem(BOX, JSON.stringify(box)); } catch (error) { /* private mode */ }
  }
  function pinBox() {
    // From the corner it opened in to its own spot, so it can move and grow from there.
    if (panel.style.left) return;
    var at = panel.getBoundingClientRect();
    panel.style.left = Math.round(at.left) + "px";
    panel.style.top = Math.round(at.top) + "px";
    panel.style.width = Math.round(at.width) + "px";
    panel.style.height = Math.round(at.height) + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
  }
  function keepOnScreen() {
    // All of it in the window (its corner too), smaller if the window is.
    if (!movable() || !panel.style.left) return;
    if (!panel.classList.contains("st-min")) {
      if (parseInt(panel.style.width, 10) > window.innerWidth - 20) panel.style.width = Math.max(300, window.innerWidth - 20) + "px";
      if (parseInt(panel.style.height, 10) > window.innerHeight - 20) panel.style.height = Math.max(260, window.innerHeight - 20) + "px";
    }
    var at = panel.getBoundingClientRect();
    var left = Math.min(Math.max(0, at.left), Math.max(0, window.innerWidth - at.width));
    var top = Math.min(Math.max(0, at.top), Math.max(0, window.innerHeight - at.height));
    panel.style.left = Math.round(left) + "px";
    panel.style.top = Math.round(top) + "px";
  }
  window.addEventListener("resize", keepOnScreen);
  function dragging(on) { document.documentElement.classList.toggle("st-dragging", on); }
  function makeMovable(bar) {
    bar.classList.add("st-drag");
    bar.addEventListener("pointerdown", function (event) {
      if (!movable() || event.button !== 0 || (event.target.closest && event.target.closest("a,button"))) return;
      pinBox();
      var startX = event.clientX, startY = event.clientY;
      var left = parseInt(panel.style.left, 10), top = parseInt(panel.style.top, 10);
      bar.setPointerCapture(event.pointerId);
      dragging(true);
      function move(e) {
        panel.style.left = Math.round(left + e.clientX - startX) + "px";
        panel.style.top = Math.round(top + e.clientY - startY) + "px";
      }
      function up() {
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", up);
        bar.removeEventListener("pointercancel", up);
        dragging(false);
        keepOnScreen();
        saveBox();
      }
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", up);
      bar.addEventListener("pointercancel", up);
    });
    var grip = el("span", "st-grip");
    grip.setAttribute("aria-hidden", "true");
    grip.addEventListener("pointerdown", function (event) {
      if (!movable() || event.button !== 0) return;
      event.preventDefault();
      pinBox();
      var startX = event.clientX, startY = event.clientY;
      var width = parseInt(panel.style.width, 10), height = parseInt(panel.style.height, 10);
      grip.setPointerCapture(event.pointerId);
      dragging(true);
      function move(e) {
        panel.style.width = Math.round(Math.min(window.innerWidth - 20, Math.max(300, width + e.clientX - startX))) + "px";
        panel.style.height = Math.round(Math.min(window.innerHeight - 20, Math.max(260, height + e.clientY - startY))) + "px";
      }
      function up() {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        dragging(false);
        saveBox();
      }
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
    });
    panel.appendChild(grip);
  }
  // Minimized, she keeps talking and the panel tells the synth nobody is looking, so its live face
  // stops (app panel-client.tsx PANEL_VIEW_TOPIC; Ray: "if they minimize, we could probably stop the
  // Anam face even while she is talking ... when they unminimize, the anam face turns back on").
  function tellView(hidden) {
    var frame = panel && panel.querySelector("iframe");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "stoin:view", hidden: hidden }, new URL(app).origin);
  }
  function minimize(on, mini) {
    if (!movable()) return;
    panel.classList.toggle("st-min", on);
    var heading = panel.querySelector(".st-bar > span");
    if (heading) heading.textContent = on ? synthName() + " is still on the call" : panel.getAttribute("aria-label");
    if (mini) {
      mini.textContent = on ? "Open" : "Minimize";
      mini.setAttribute("aria-label", on ? "Open the conversation" : "Minimize; " + synthName() + " keeps talking");
    }
    tellView(on);
    keepOnScreen();
    saveBox();
  }

  // For checking the frame in a browser before a synth sends a move: only with ?stoin-test=1.
  if (/[?&]stoin-test=1(&|$)/.test(location.search)) { window.__stoinShowPage = showPage; window.__stoinSection = function (heading) { scrollToSection(shell ? shell.contentDocument : document, heading); }; }

  window.addEventListener("popstate", function (event) {
    if (shell && !(event.state && event.state.stoinShell)) closeShell(true);
  });

  // The homepage's Lucy card holds the panel (Ray, 2026-12-09), but the panel lives on the page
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

  function open(resume) {
    if (panel) return;
    if (needsOwnTab()) {
      window.open(talkUrl(true), "_blank", "noopener");
      return;
    }
    panel = el("div", "st-panel");
    // Ray, 2026-12-09 (homepage redesign): a page with a [data-stoin-dock] element (the homepage's
    // Lucy card) holds the panel in that card, so the stage beside her stays in view while she talks.
    var dock = document.querySelector("[data-stoin-dock]");
    var docked = dock && window.innerWidth > 900;
    if (docked) {
      panel.classList.add("st-docked");
      dock.classList.add("is-talking");
    } else if (isPhone()) {
      panel.classList.add("st-phone");
      document.documentElement.classList.add("st-phone-on");
    } else if (topRight) panel.classList.add("st-top");
    if (size && !panel.classList.contains("st-docked") && !isPhone()) {
      panel.style.width = "min(" + size.width + "px, calc(100vw - 36px))";
      panel.style.height = "min(" + size.height + "px, calc(100vh - 18px - " + (topRight ? "var(--st-top, 96px)" : "18px") + "))";
    }
    document.documentElement.classList.add("st-talking");
    panel.setAttribute("role", "dialog");
    var title = !site && window.StoinSynth ? "Talk with " + window.StoinSynth.name : label;
    panel.setAttribute("aria-label", title);
    var bar = el("div", "st-bar");
    bar.appendChild(el("span", "", title));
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
    signin.title = "Have an account? Sign in, then press Talk with Lucy again and Lucy will know your account";
    var wide = el("a", "st-wide-link", "Bigger");
    wide.href = "#";
    wide.addEventListener("click", function (event) {
      event.preventDefault();
      panel.classList.toggle("st-wide");
      wide.textContent = panel.classList.contains("st-wide") ? "Smaller" : "Bigger";
      // The owner's own size (data-size) is set on the box, so it steps aside for "Bigger".
      if (size && !panel.style.left) panel.style.width = panel.classList.contains("st-wide") ? "" : "min(" + size.width + "px, calc(100vw - 36px))";
    });
    var own = el("a", "st-own", "Own tab");
    own.href = talkUrl(true);
    own.target = "_blank";
    own.rel = "noopener";
    own.addEventListener("click", close);
    var x = el("button", "", "\u00d7");
    x.type = "button";
    x.setAttribute("aria-label", "Close and leave the meeting");
    x.addEventListener("click", leave);
    // A sign-in reaches the panel only on stoin.ai itself (app talk-client.tsx); elsewhere Lucy
    // opens the guest room, so the link would only mislead (Ray, 2026-12-09, on the preview).
    if (!site && /(^|\.)stoin\.ai$/.test(location.hostname)) {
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
    var mini = null;
    if (!docked && !isPhone()) {
      mini = el("a", "st-mini", "Minimize");
      mini.href = "#";
      mini.setAttribute("aria-label", "Minimize; " + synthName() + " keeps talking");
      mini.addEventListener("click", function (event) {
        event.preventDefault();
        minimize(!panel.classList.contains("st-min"), mini);
      });
      tools.insertBefore(document.createTextNode("  "), tools.firstChild);
      tools.insertBefore(mini, tools.firstChild);
    }
    var frame = el("iframe");
    frame.src = talkUrl() + (resume === true ? "&resume=1" : "");
    frame.title = label;
    frame.allow = "microphone; camera; display-capture; autoplay; fullscreen; clipboard-write";
    panel.appendChild(bar);
    panel.appendChild(frame);
    document.body.appendChild(panel);
    placeDocked();
    fitPhone();
    button.hidden = true;
    talking(true);
    if (mini) {
      makeMovable(bar);
      // Where they had put it on the last page (this tab only).
      var box = null;
      try { box = JSON.parse(sessionStorage.getItem(BOX) || "null"); } catch (error) { box = null; }
      if (box && resume === true) {
        if (box.left !== undefined && box.width) {
          panel.style.left = box.left + "px"; panel.style.top = box.top + "px";
          panel.style.width = box.width + "px"; panel.style.height = box.height + "px";
          panel.style.right = "auto"; panel.style.bottom = "auto";
          keepOnScreen();
        }
        if (box.min) { minimize(true, mini); frame.addEventListener("load", function () { setTimeout(function () { tellView(true); }, 1500); }); }
      }
    }
  }

  // Ray, 2026-12-09 (homepage redesign, bridge proof): Lucy can switch the stage beside her panel.
  // Her room (app, lib/site-stage.ts) posts {type: "stoin:stage", v: 1, view}; only from the app's
  // own origin, only from our panel's frame, only one of the page's own views. A page without a
  // stage (window.StoinStage) ignores it.
  window.addEventListener("message", function (event) {
    var frame = document.querySelector(".st-panel iframe");
    if (event.origin !== new URL(app).origin || !frame || event.source !== frame.contentWindow) return;
    var data = event.data || {};
    if (data.type === "stoin:stay") { clearTimeout(leaving); pullUp(); return; }
    if (data.type === "stoin:leave") { if (leaving) close(); return; }
    if (data.type === "stoin:grow") { pullUp(); return; }
    if (data.type === "stoin:synth-as" && typeof data.name === "string" && /^[A-Z][A-Za-z' .-]{0,23}$/.test(data.name)) {
      // The synth became another of Stoin's synths (the secret switch phrase, 2026-12-18): the
      // box's title and the minimized pill say who is talking now.
      label = "Talk with " + data.name;
      button.setAttribute("aria-label", label);
      if (panel) {
        panel.setAttribute("aria-label", label);
        var heading = panel.querySelector(".st-bar > span");
        if (heading) heading.textContent = panel.classList.contains("st-min") ? data.name + " is still on the call" : label;
      }
      return;
    }
    if (data.type !== "stoin:stage" || data.v !== 1) return;
    collapse();
    var section = typeof data.section === "string" ? data.section.slice(0, 120) : "";
    if (typeof data.page === "string") return showPage(data.page, section);
    if (typeof data.view !== "string") {
      if (section) scrollToSection(shell ? shell.contentDocument : document, section);
      return;
    }
    var stage = window.StoinStage;
    if (stage && stage.topics && stage.topics.indexOf(data.view) !== -1) {
      // A scene of this page: back to it first if the synth had taken them elsewhere.
      closeShell();
      setTimeout(stageIntoView, 60);
      stage.show(data.view, { by: "lucy" });
    }
  });

  button.addEventListener("click", function () { open(false); });
  if (wasTalking() && !needsOwnTab() && (slim || !site)) open(true);
})();
