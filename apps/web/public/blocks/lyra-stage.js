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
  css.textContent +=
    "[data-lyra-view]{background:#fffdf8;color:#1d2a2a;border-radius:18px;overflow:hidden;font:15px/1.45 Manrope Variable,system-ui,sans-serif;min-height:420px}" +
    "[data-lyra-view] img{display:block;width:100%;height:260px;object-fit:cover}" +
    "[data-lyra-view] .ly-row img{width:120px;height:84px;border-radius:10px}" +
    "[data-lyra-view] .ly-body{padding:18px 22px 22px}" +
    ".ly-homes{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px}.ly-homes h3{grid-column:1/-1}" +
    ".ly-homes .ly-row{flex-direction:column;align-items:stretch;gap:8px;border:0;padding:0}" +
    "[data-lyra-view] .ly-homes .ly-row img{width:100%;height:200px;border-radius:14px}" +
    ".ly-form{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.ly-field{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#56615f}" +
    ".ly-field:first-child{grid-column:1/-1}.ly-field select,.ly-field input{font:inherit;color:#1d2a2a;padding:9px 10px;border:1px solid #d9d1c2;border-radius:10px;background:#fff}" +
    ".ly-form .ly-btn{grid-column:1/-1;border:0;cursor:pointer;font:inherit;font-weight:700;text-align:center}";
  document.head.appendChild(css);

  var card = null;
  var asked = 0;
  // Ray, 2026-12-09 ("Yes, build it"): on the homepage the stage is part of the page, beside
  // Lyra's card, with tabs (our homes, each home, your stay) she switches as she talks and the
  // visitor can click. Every other page keeps the card beside her panel.
  var stage = document.querySelector("[data-lyra-stage]");
  var view = stage && stage.querySelector("[data-lyra-view]");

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

  function setTab(tab) {
    if (!stage) return;
    var tabs = stage.querySelectorAll("[data-show]");
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute("data-show") + ":" + (tabs[i].getAttribute("data-item") || "") === tab;
      tabs[i].setAttribute("aria-selected", on ? "true" : "false");
      tabs[i].classList.toggle("is-on", on);
    }
  }

  function frame(image, alt, tab) {
    if (view) {
      setTab(tab || "");
      view.textContent = "";
      if (image) {
        var picture = el("img");
        picture.src = image;
        picture.alt = alt || "";
        view.appendChild(picture);
      }
      var inside = el("div", "ly-body");
      view.appendChild(inside);
      return inside;
    }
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
    var body = frame(null, "", "homes:");
    if (!view) body.style.paddingTop = "44px";
    else body.classList.add("ly-homes");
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
    var body = frame(home.image, home.name, "house:" + home.key);
    body.appendChild(el("h3", "", home.name));
    body.appendChild(el("p", "ly-sub", home.town));
    body.appendChild(el("p", "ly-small", facts(home)));
    var actions = el("div", "ly-actions");
    actions.appendChild(link("See the home", home.page, "ly-btn"));
    body.appendChild(actions);
  }

  // The "Your stay" tab, clicked before Lyra has their dates: pick a home, dates and group.
  function stayForm(home) {
    var body = frame(home ? home.image : null, home ? home.name : "", "stay:");
    body.appendChild(el("h3", "", "Your stay"));
    body.appendChild(el("p", "ly-sub", "The live price for your dates, straight from our booking system."));
    var form = el("form", "ly-form");
    var pick = el("select");
    pick.setAttribute("aria-label", "Home");
    homes.forEach(function (each) {
      var option = el("option", "", each.name + " · sleeps " + each.sleeps);
      option.value = each.key;
      if (home && each.key === home.key) option.selected = true;
      pick.appendChild(option);
    });
    function field(label, input) {
      var wrap = el("label", "ly-field");
      wrap.appendChild(el("span", "", label));
      wrap.appendChild(input);
      return wrap;
    }
    var arrive = el("input"); arrive.type = "date"; arrive.required = true;
    var leave = el("input"); leave.type = "date"; leave.required = true;
    var people = el("input"); people.type = "number"; people.min = "1"; people.max = "40"; people.value = "12";
    form.appendChild(field("Home", pick));
    form.appendChild(field("Check-in", arrive));
    form.appendChild(field("Check-out", leave));
    form.appendChild(field("Guests", people));
    var go = el("button", "ly-btn", "Check the price");
    go.type = "submit";
    form.appendChild(go);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      showStay(byKey[pick.value], { arrival: arrive.value, departure: leave.value, guests: parseInt(people.value, 10) || 2 });
    });
    body.appendChild(form);
  }

  function showStay(home, details) {
    var body = frame(home.image, home.name, "stay:");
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
      if (view === "stay" && (!home || !details.arrival)) return stayForm(home);
      if (view === "homes" || !home) return showHomes();
      if (view === "house") return showHouse(home);
      showStay(home, details);
    },
  };
  window.addEventListener("resize", place);

  if (stage) {
    stage.addEventListener("click", function (event) {
      var tab = event.target && event.target.closest ? event.target.closest("[data-show]") : null;
      if (!tab) return;
      window.StoinStage.show(tab.getAttribute("data-show"), { by: "visitor", details: { item: tab.getAttribute("data-item") || "" } });
    });
    showHomes();
  }
})();
