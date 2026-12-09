/* Lyra's stage on utopiahomes.com (Ray, 2026-12-09, Stoin part 3: docs/synth-session.md in the
   Stoin app). While a visitor talks with Lyra in her panel, she can show a card beside it: all our
   homes, one home, or one home for the visitor's dates and group with the live price and a Book
   button. Her room passes only a scene name and checked details (talk-to-lucy.js accepts them
   only from her own panel); the price comes from /api/quote (Lodgify), never from Lyra, and
   booking stays the visitor's own click into Lodgify's checkout.
   The homes come from the page itself (script#stoin-stage-homes, BaseLayout.astro). */
(function () {
  "use strict";
  var data = document.getElementById("stoin-stage-homes");
  if (!data || window.StoinStage) return;
  var homes = [];
  try { homes = JSON.parse(data.textContent || "[]"); } catch (error) { return; }
  var byKey = {};
  homes.forEach(function (home) { byKey[home.key] = home; });

  var css = document.createElement("style");
  css.textContent =
    ".ly-stage{position:fixed;z-index:2147483000;width:min(380px,calc(100vw - 32px));max-height:calc(100vh - 120px);overflow:auto;" +
    "background:#fffdf8;color:#1d2a2a;border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.28);font:15px/1.45 Manrope Variable,system-ui,sans-serif;" +
    "opacity:0;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease}" +
    ".ly-stage.on{opacity:1;transform:none}" +
    ".ly-stage img{display:block;width:100%;height:190px;object-fit:cover;border-radius:18px 18px 0 0}" +
    ".ly-body{padding:14px 18px 18px}.ly-body h3{margin:0 0 4px;font:600 24px/1.15 Cormorant Garamond,serif}" +
    ".ly-sub{margin:0 0 10px;color:#56615f;font-size:14px}.ly-price{margin:10px 0 2px;font-size:26px;font-weight:700}" +
    ".ly-small{margin:0;color:#56615f;font-size:13px}.ly-row{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #ece6da;color:inherit;text-decoration:none}" +
    ".ly-row:first-of-type{border-top:0}.ly-row img{width:84px;height:62px;border-radius:10px;flex:0 0 auto}" +
    ".ly-row b{display:block}.ly-actions{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}" +
    ".ly-btn{display:inline-block;padding:10px 16px;border-radius:999px;background:#1f5c58;color:#fff;font-weight:700;text-decoration:none}" +
    ".ly-btn.alt{background:transparent;color:#1f5c58;border:1px solid #1f5c58}" +
    ".ly-x{position:absolute;top:8px;right:8px;width:32px;height:32px;border:0;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:18px;cursor:pointer}" +
    ".ly-said{position:absolute;top:10px;left:12px;padding:3px 10px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font-size:12px}";
  document.head.appendChild(css);

  var card = null;
  var asked = 0;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function link(text, href, cls, own) {
    var a = el("a", cls, text);
    a.href = href;
    if (own) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }
  function usd(amount) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
  }
  function dates(arrival, departure) {
    var day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    var year = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "UTC" });
    var a = new Date(arrival + "T00:00:00Z"), d = new Date(departure + "T00:00:00Z");
    return day.format(a) + " – " + day.format(d) + ", " + year.format(d);
  }
  function facts(home) {
    return ["Sleeps " + home.sleeps, home.bedrooms + " bedrooms", home.baths + " baths", home.pool ? "pool" : "", home.hotTub ? "hot tub" : "", home.dogs]
      .filter(Boolean).join(" · ");
  }

  // Beside Lyra's panel when it is open on a wide screen; else the bottom left corner.
  function place() {
    if (!card) return;
    var panel = document.querySelector(".st-panel");
    var box = panel && panel.getBoundingClientRect();
    if (box && box.width && box.left > 400 && window.innerWidth > 900) {
      card.style.top = Math.max(16, box.top) + "px";
      card.style.left = Math.max(16, box.left - 396) + "px";
      card.style.bottom = "";
    } else {
      card.style.top = "";
      card.style.left = "16px";
      card.style.bottom = "16px";
    }
  }

  function frame(image, alt) {
    card = card || el("section", "ly-stage");
    card.setAttribute("aria-live", "polite");
    card.setAttribute("aria-label", "What Lyra is showing");
    card.textContent = "";
    if (image) {
      var img = el("img");
      img.src = image;
      img.alt = alt || "";
      card.appendChild(img);
    }
    card.appendChild(el("span", "ly-said", "Lyra is showing this"));
    var x = el("button", "ly-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.addEventListener("click", function () { card.classList.remove("on"); });
    card.appendChild(x);
    if (!card.parentNode) document.body.appendChild(card);
    place();
    requestAnimationFrame(function () { card.classList.add("on"); });
    var body = el("div", "ly-body");
    card.appendChild(body);
    return body;
  }

  function showHomes() {
    var body = frame(null);
    body.style.paddingTop = "44px";
    body.appendChild(el("h3", "", "Our homes"));
    homes.forEach(function (home) {
      var row = link("", home.page, "ly-row");
      var img = el("img");
      img.src = home.image;
      img.alt = "";
      var words = el("span");
      words.appendChild(el("b", "", home.name));
      words.appendChild(el("span", "ly-small", home.town + " · sleeps " + home.sleeps));
      row.appendChild(img);
      row.appendChild(words);
      body.appendChild(row);
    });
  }

  function showHouse(home) {
    var body = frame(home.image, home.name);
    body.appendChild(el("h3", "", home.name));
    body.appendChild(el("p", "ly-sub", home.town));
    body.appendChild(el("p", "ly-small", facts(home)));
    var actions = el("div", "ly-actions");
    actions.appendChild(link("See the home", home.page, "ly-btn"));
    body.appendChild(actions);
  }

  function showStay(home, details) {
    var body = frame(home.image, home.name);
    body.appendChild(el("h3", "", home.name));
    var when = details.arrival && details.departure ? dates(details.arrival, details.departure) : "Pick your dates";
    body.appendChild(el("p", "ly-sub", when + (details.guests ? " · " + details.guests + " guests" : "")));
    var price = el("p", "ly-small", "Checking the live price…");
    body.appendChild(price);
    var actions = el("div", "ly-actions");
    body.appendChild(actions);
    if (!details.arrival || !details.departure) {
      price.textContent = "Tell Lyra your dates, or pick them on the home's booking card.";
      actions.appendChild(link("See the home", home.page, "ly-btn"));
      return;
    }
    var query = "home=" + encodeURIComponent(home.key) + "&arrival=" + details.arrival + "&departure=" + details.departure +
      "&guests=" + (details.guests || 2);
    var mine = ++asked;
    fetch("/api/quote?" + query).then(function (response) { return response.json(); }).then(function (quote) {
      if (mine !== asked) return;
      if (quote.ok) {
        price.className = "ly-price";
        price.textContent = usd(quote.quote.total);
        var fees = (quote.quote.fees || []).map(function (fee) { return fee.name + " " + usd(fee.value); }).join(", ");
        price.insertAdjacentElement("afterend", el("p", "ly-small", "Total for " + quote.nights + " nights" + (fees ? ", including " + fees : "") + ". Booking direct saves 10% over Airbnb."));
        actions.appendChild(link("Book these dates", quote.checkout, "ly-btn", true));
        actions.appendChild(link("See the home", quote.page, "ly-btn alt"));
      } else {
        price.textContent = (quote.reason || "Not available for those dates") + ".";
        actions.appendChild(link("Try other dates", quote.page || home.page, "ly-btn"));
      }
    }).catch(function () {
      if (mine !== asked) return;
      price.textContent = "The live price couldn't be checked just now.";
      actions.appendChild(link("See prices on the home's page", home.page, "ly-btn"));
    });
  }

  window.StoinStage = {
    topics: ["homes", "house", "stay"],
    show: function (view, options) {
      var details = (options && options.details) || {};
      var home = details.item && byKey[details.item];
      if (view === "homes" || !home) return showHomes();
      if (view === "house") return showHouse(home);
      showStay(home, details);
    },
  };
  window.addEventListener("resize", place);
})();
