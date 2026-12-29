// Stoin Sites frame bridge, version 2. Loaded only by the edit build, after markdown-inline.js.
// Lets the owner click and retype wording, pick photos and sections, and talks to the Stoin editor
// through postMessage. Version 2 (2026-11-19) adds photos, article and legal paragraphs, and sections.
(function () {
  "use strict";

  var script = document.currentScript;
  var parentOrigin = (script && script.getAttribute("data-parent")) || "https://app.stoin.ai";
  var keySelector = "[data-stoin-key]";
  var photoSelector = "img[data-stoin-image]";
  var md = window.StoinMarkdown;

  var published = new Map();
  var photos = new Map();
  var selected = null;
  var baseline = "";
  var dirty = false;
  var forwarding = false;
  var outline = null;
  var template = null;
  var fixedSections = new Map();
  var publishedOrder = [];
  var draftImages = {};
  // A new post (/_stoin/post): the editor sends the whole draft; nothing of it is in the page.
  var postRoot = null;
  var readonly = false;
  var POST_TAGS = { p: "p", h2: "h2", h3: "h3", quote: "blockquote", li: "li" };

  var sheet = new CSSStyleSheet();
  sheet.replaceSync(
    "span[data-stoin-key]{all:unset!important}" +
      "[data-stoin-key][data-stoin-lines]{white-space:pre-line!important}" +
      "[data-stoin-key]:hover,img[data-stoin-image]:hover{outline:1px solid rgba(37,99,235,.6)!important;outline-offset:1px!important;cursor:text!important}" +
      "img[data-stoin-image]:hover{cursor:pointer!important}" +
      "[data-stoin-key][data-stoin-highlight],[data-stoin-section][data-stoin-highlight]{outline:2px solid rgba(37,99,235,.75)!important;outline-offset:2px!important}" +
      "[data-stoin-key][data-stoin-selected],img[data-stoin-image][data-stoin-selected]{outline:2px solid #2563eb!important;outline-offset:2px!important}" +
      "[data-stoin-key][data-stoin-selected]{white-space:pre-wrap!important;cursor:text!important}" +
      // Taken off the page (hidden.mjs): faded here so it can be put back; the website leaves it out.
      "[data-stoin-key][data-stoin-off],img[data-stoin-image][data-stoin-off]{opacity:.35!important;outline:1px dashed #6b7280!important;outline-offset:1px!important}" +
      "[data-stoin-key][data-stoin-off]{text-decoration:line-through!important}" +
      "[data-stoin-section][hidden],[data-stoin-replaced]{display:none!important}" +
      "[data-stoin-list-item][hidden]{display:none!important}" +
      "[data-stoin-post] [data-stoin-key]:empty::before{content:attr(data-placeholder);opacity:.4}" +
      "[data-stoin-post]:not([data-stoin-readonly]) [data-stoin-key]{min-height:1.2em}" +
      "[data-stoin-post] img[data-stoin-image]:not([src]){display:block;width:100%;aspect-ratio:1200/630;background:rgba(127,127,127,.18)}" +
      // While the owner is showing where (setPick): the mouse says so, and nothing else on the page reacts.
      "[data-stoin-pick] *{user-select:none!important}[data-stoin-pick=spot] *,[data-stoin-pick=mark] *{cursor:crosshair!important}[data-stoin-pick]:not([data-stoin-pick=spot]):not([data-stoin-pick=mark]) *{cursor:pointer!important}" +
      "[data-stoin-pick] [data-stoin-key]:hover,[data-stoin-pick] img[data-stoin-image]:hover{outline:none!important}" +
      "[data-stoin-readonly] [data-stoin-key]:hover,[data-stoin-readonly] img:hover{outline:none!important;cursor:auto!important}",
  );
  document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);

  function send(type, fields) {
    if (window.parent === window) return;
    try {
      window.parent.postMessage(Object.assign({ stoin: "edit", type: type }, fields), parentOrigin);
    } catch (error) {
      // The page keeps working when no editor is listening.
    }
  }

  function matching(selector, attribute, key) {
    return Array.prototype.filter.call(document.querySelectorAll(selector), function (element) {
      return element.getAttribute(attribute) === key;
    });
  }
  function elementsFor(key) {
    return matching(keySelector, "data-stoin-key", key);
  }

  function isMarkdown(element) {
    return element.getAttribute("data-stoin-format") === "markdown";
  }
  function marksOf(element) {
    return element.getAttribute("data-stoin-marks") || "inline";
  }
  function valueOf(element) {
    // Its last bold taken off, such a line is plain wording again.
    if (element.hasAttribute("data-stoin-drawn") && !element.querySelector("strong,b,em,i,a,code")) return element.textContent;
    return isMarkdown(element) ? md.toMarkdown(md.fromElement(element), marksOf(element)) : element.textContent;
  }

  // A plain line with some words bold or a link in it (marks.mjs draws it on the website): drawn here too, and
  // edited like a paragraph. Not when reading it back would change it, or when it is also broken in two.
  var MARKS = /\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\s]+\)/;
  function drawMarks(element, value) {
    if (element.tagName === "OPTION" || !MARKS.test(value) || value.indexOf("\n") !== -1) return false;
    var nodes = md.parse(value, "inline");
    if (!nodes || md.toMarkdown(nodes, "inline") !== value) return false;
    element.setAttribute("data-stoin-format", "markdown");
    element.setAttribute("data-stoin-drawn", "");
    element.removeAttribute("data-stoin-lines");
    md.render(element, nodes);
    return true;
  }

  function setText(key, value) {
    elementsFor(key).forEach(function (element) {
      if (element === selected || valueOf(element) === value) return;
      if (isMarkdown(element) && !element.hasAttribute("data-stoin-drawn")) {
        var nodes = md.parse(value, marksOf(element));
        md.render(element, nodes || [{ type: "text", value: value }]);
      } else if (!drawMarks(element, value)) {
        if (element.hasAttribute("data-stoin-drawn")) {
          element.removeAttribute("data-stoin-drawn");
          element.removeAttribute("data-stoin-format");
        }
        element.textContent = value;
        // A line the owner broke in two shows so here too (hidden.mjs writes <br> on the website).
        element.toggleAttribute("data-stoin-lines", value.indexOf("\n") !== -1);
      }
    });
  }

  function setPhoto(key, src) {
    matching(photoSelector, "data-stoin-image", key).forEach(function (image) {
      if (image.getAttribute("src") !== src) image.setAttribute("src", src);
      image.removeAttribute("srcset");
    });
  }

  function sectionOf(element) {
    var section = element && element.closest("[data-stoin-section]");
    return section ? section.getAttribute("data-stoin-section") : "";
  }

  function announce() {
    send("ready", {
      path: location.pathname,
      title: document.title,
      keys: Array.from(published.keys()),
      page: outline ? outline.page : "",
      post: Boolean(postRoot),
      // This page can be drawn on (setPick "mark"): the editor offers its marker only then.
      marks: true,
    });
  }

  // ---- A new post -------------------------------------------------------------------------------

  function postBlock(block) {
    var tag = POST_TAGS[block.kind];
    if (!tag || typeof block.id !== "string" || !/^[\w-]{1,40}$/.test(block.id)) return null;
    var element = document.createElement(tag);
    var target = element;
    if (block.kind === "quote") {
      target = document.createElement("p");
      element.appendChild(target);
    }
    target.setAttribute("data-stoin-key", "post.b." + block.id);
    target.setAttribute("data-stoin-format", "markdown");
    target.setAttribute("data-stoin-marks", "inline");
    target.setAttribute("data-placeholder", block.kind === "p" ? "Write here…" : block.kind === "li" ? "List item" : block.kind === "quote" ? "Quote" : "Heading");
    var text = typeof block.text === "string" ? block.text : "";
    var nodes = md.parse(text, "inline");
    md.render(target, nodes || [{ type: "text", value: text }]);
    return element;
  }

  function renderPost(post, focusKey) {
    // Never under the owner's fingers: what they are typing is the newest version.
    // A selected photo isn't typing: its new picture is shown at once.
    if (selected && selected.hasAttribute("data-stoin-key") && postRoot.contains(selected) && !focusKey) return;
    finish(false);
    var title = postRoot.querySelector('[data-stoin-key="post.title"]');
    var subtitle = postRoot.querySelector('[data-stoin-key="post.subtitle"]');
    var meta = postRoot.querySelector("[data-stoin-post-meta]");
    if (title) title.textContent = typeof post.title === "string" ? post.title : "";
    if (subtitle) {
      subtitle.textContent = typeof post.subtitle === "string" ? post.subtitle : "";
      subtitle.hidden = readonly && !subtitle.textContent;
    }
    if (meta) meta.textContent = typeof post.meta === "string" ? post.meta : "";
    var figure = postRoot.querySelector("[data-stoin-post-photo]");
    var image = figure && figure.querySelector("img");
    var photo = typeof post.photo === "string" && /^(?:data:image\/(?:webp|jpeg|png);|\/images\/)/.test(post.photo) ? post.photo : "";
    if (image) {
      if (photo) image.setAttribute("src", photo);
      else image.removeAttribute("src");
    }
    if (figure) figure.hidden = readonly && !photo;
    var body = postRoot.querySelector("[data-stoin-post-body]");
    while (body.firstChild) body.removeChild(body.firstChild);
    var list = null;
    (Array.isArray(post.blocks) ? post.blocks : []).forEach(function (block) {
      var element = block && typeof block === "object" ? postBlock(block) : null;
      if (!element) return;
      if (block.kind === "li") {
        if (!list) {
          list = document.createElement("ul");
          body.appendChild(list);
        }
        list.appendChild(element);
        return;
      }
      list = null;
      body.appendChild(element);
    });
    if (focusKey && !readonly) {
      var focus = elementsFor(focusKey)[0];
      if (focus) {
        select(focus);
        var range = document.createRange();
        range.selectNodeContents(focus);
        range.collapse(false);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }

  function remember(root) {
    root.querySelectorAll(keySelector).forEach(function (element) {
      var key = element.getAttribute("data-stoin-key");
      if (!isMarkdown(element)) drawMarks(element, element.textContent);
      if (!published.has(key)) published.set(key, valueOf(element));
    });
    root.querySelectorAll(photoSelector).forEach(function (image) {
      var key = image.getAttribute("data-stoin-image");
      if (!photos.has(key)) photos.set(key, image.getAttribute("src"));
    });
  }

  function start() {
    postRoot = document.querySelector("[data-stoin-post]");
    template = document.querySelector("template[data-stoin-layout]");
    if (template) {
      try {
        outline = JSON.parse(template.getAttribute("data-stoin-layout"));
      } catch (error) {
        outline = null;
      }
      document.querySelectorAll("[data-stoin-section]").forEach(function (section) {
        var id = section.getAttribute("data-stoin-section");
        if (!section.hidden) publishedOrder.push(id);
        if (!section.hasAttribute("data-stoin-added")) fixedSections.set(id, section);
      });
    }
    remember(document);
    announce();
  }

  // ---- Typing ---------------------------------------------------------------------------------

  function finish(commit) {
    var element = selected;
    if (!element) return;
    var changed = dirty;
    selected = null;
    dirty = false;
    element.removeAttribute("contenteditable");
    element.removeAttribute("data-stoin-selected");
    if (commit && changed && element.hasAttribute("data-stoin-key")) {
      send("commit", { key: element.getAttribute("data-stoin-key"), value: valueOf(element) });
    }
  }

  function placeCaret(event) {
    if (!event || !document.caretRangeFromPoint) return;
    var range = document.caretRangeFromPoint(event.clientX, event.clientY);
    if (!range || !selected || !selected.contains(range.startContainer)) return;
    var selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function boxOf(element) {
    var box = element.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  }

  function select(element, event) {
    if (element === selected) return;
    finish(true);
    selected = element;
    baseline = valueOf(element);
    dirty = false;
    element.setAttribute("data-stoin-selected", "");
    if (element.tagName !== "OPTION") {
      // Paragraphs keep their bold, italics and links while typing; other wording is plain text.
      element.setAttribute("contenteditable", isMarkdown(element) ? "true" : "plaintext-only");
      element.focus({ preventScroll: true });
      placeCaret(event);
    }
    send("select", {
      key: element.getAttribute("data-stoin-key"),
      rect: boxOf(element),
      format: isMarkdown(element) ? "markdown" : "text",
      section: sectionOf(element),
    });
  }

  function selectPhoto(image) {
    finish(true);
    selected = image;
    image.setAttribute("data-stoin-selected", "");
    var width = Number(image.getAttribute("width")) || image.naturalWidth || image.width;
    var height = Number(image.getAttribute("height")) || image.naturalHeight || image.height;
    send("select", {
      key: image.getAttribute("data-stoin-image"),
      rect: boxOf(image),
      photo: true,
      width: width,
      height: height,
      section: sectionOf(image),
    });
  }

  function clearHighlight() {
    document.querySelectorAll("[data-stoin-highlight]").forEach(function (element) {
      element.removeAttribute("data-stoin-highlight");
    });
  }

  function ownText(element) {
    var text = Array.prototype.filter
      .call(element.childNodes, function (node) {
        return node.nodeType === Node.TEXT_NODE;
      })
      .map(function (node) {
        return node.textContent;
      })
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    return (text || element.getAttribute("alt") || element.getAttribute("aria-label") || "").slice(0, 300);
  }

  document.addEventListener(
    "click",
    function (event) {
      if (forwarding) return;
      var target = event.target instanceof Element ? event.target : event.target.parentElement;
      if (!target) return;

      var marked = target.closest(keySelector);
      var photo = target.closest(photoSelector);
      var link = target.closest("a[href]");
      // A wash or gradient drawn over a picture takes the click, and the owner was told the picture
      // couldn't be edited (utopiahomes.com's living-room photo, 2026-12-27): use the photo under it.
      if (!marked && !photo && !link) {
        photo =
          document.elementsFromPoint(event.clientX, event.clientY).find(function (element) {
            return element.matches(photoSelector);
          }) || null;
      }

      // The review copy only shows the post.
      if (readonly) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (photo && !marked) {
        event.preventDefault();
        event.stopPropagation();
        selectPhoto(photo);
        return;
      }

      if (marked) {
        if (link) {
          event.preventDefault();
          event.stopPropagation();
        }
        // A label would move focus to its control and end the typing, so its control is switched here.
        var label = target.closest("label");
        if (label && label.control) {
          event.preventDefault();
          forwarding = true;
          label.control.click();
          forwarding = false;
        }
        select(marked, event);
        return;
      }

      if (link) {
        event.preventDefault();
        event.stopPropagation();
        var url = new URL(link.href, location.href);
        if (url.origin !== location.origin) return;
        send("navigate", { path: url.pathname + url.search + url.hash });
        location.assign(url.href);
        return;
      }

      finish(true);
      if (selected) selected.removeAttribute("data-stoin-selected");
      selected = null;
      send("unmapped", { path: location.pathname, text: ownText(target), section: sectionOf(target) });
    },
    true,
  );

  document.addEventListener(
    "auxclick",
    function (event) {
      if (event.target instanceof Element && event.target.closest("a[href]")) event.preventDefault();
    },
    true,
  );

  document.addEventListener(
    "submit",
    function (event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );

  function typingIn(event) {
    return Boolean(selected && selected.hasAttribute("data-stoin-key") && (event.target === selected || selected.contains(event.target)));
  }

  document.addEventListener(
    "keydown",
    function (event) {
      if (!typingIn(event)) return;
      event.stopPropagation();
      var postKey = postRoot && postRoot.contains(selected) ? selected.getAttribute("data-stoin-key") : "";
      if (event.key === "Enter") {
        event.preventDefault();
        finish(true);
        // In a post, Enter after a paragraph starts the next one.
        if (postKey) send("enter", { key: postKey });
      } else if (event.key === "Backspace" && postKey.indexOf("post.b.") === 0 && selected.textContent === "") {
        event.preventDefault();
        finish(false);
        send("remove", { key: postKey });
      } else if (event.key === "Escape") {
        event.preventDefault();
        var key = selected.getAttribute("data-stoin-key");
        var wasDirty = dirty;
        finish(false);
        setText(key, baseline);
        if (wasDirty) send("input", { key: key, value: baseline });
      }
    },
    true,
  );

  // A space typed into a button or menu heading is wording, not a press of that control.
  document.addEventListener(
    "keyup",
    function (event) {
      if (typingIn(event) && event.key === " ") event.preventDefault();
    },
    true,
  );

  document.addEventListener(
    "beforeinput",
    function (event) {
      if (!typingIn(event)) return;
      if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") event.preventDefault();
      // Legal pages have links only, so bold and italics can't be added there.
      if (/^format/.test(event.inputType) && marksOf(selected) === "links") event.preventDefault();
    },
    true,
  );

  document.addEventListener(
    "paste",
    function (event) {
      if (!typingIn(event)) return;
      event.preventDefault();
      var text = (event.clipboardData ? event.clipboardData.getData("text/plain") : "").replace(/\s*[\r\n]+\s*/g, " ");
      document.execCommand("insertText", false, text);
    },
    true,
  );

  document.addEventListener(
    "drop",
    function (event) {
      if (typingIn(event)) event.preventDefault();
    },
    true,
  );

  document.addEventListener(
    "input",
    function (event) {
      if (!typingIn(event)) return;
      var key = selected.getAttribute("data-stoin-key");
      var value = valueOf(selected);
      dirty = true;
      setText(key, value);
      send("input", { key: key, value: value });
    },
    true,
  );

  document.addEventListener(
    "focusout",
    function (event) {
      if (!selected || !selected.hasAttribute("data-stoin-key")) return;
      if (event.relatedTarget && selected.contains(event.relatedTarget)) return;
      if (event.target === selected || selected.contains(event.target)) finish(true);
    },
    true,
  );

  // ---- Sections -------------------------------------------------------------------------------

  // Rows (2026-11-27): a section with rows redraws its whole list from the saved rows, one copy of
  // the blank row template per row, its keys stamped with the row's id. Top-level fields skip
  // anything inside the list, so a section "title" and a row "title" never mix.
  var iconPaths = null;
  function iconPath(name) {
    if (!iconPaths) {
      var holder = document.querySelector("template[data-stoin-icons]");
      try {
        iconPaths = holder ? JSON.parse(holder.getAttribute("data-stoin-icons")) : {};
      } catch (error) {
        iconPaths = {};
      }
    }
    return iconPaths[name] || iconPaths.star || "";
  }

  function fillRow(row, rowPrefix, values) {
    row.querySelectorAll("[data-stoin-key]").forEach(function (element) {
      var field = element.getAttribute("data-stoin-key").split(".").pop();
      element.setAttribute("data-stoin-key", rowPrefix + field);
      var value = typeof values[field] === "string" ? values[field] : "";
      if (element !== selected && element.textContent !== value) element.textContent = value;
      element.hidden = value === "";
    });
    row.querySelectorAll("img[data-stoin-image]").forEach(function (image) {
      var field = image.getAttribute("data-stoin-image").split(".").pop();
      image.setAttribute("data-stoin-image", rowPrefix + field);
      var value = typeof values[field] === "string" ? values[field] : "";
      var src = draftImages[rowPrefix + field] || (value.indexOf("/images/") === 0 ? value : "");
      if (src && image.getAttribute("src") !== src) image.setAttribute("src", src);
      image.setAttribute("alt", typeof values.photoAlt === "string" ? values.photoAlt : "");
    });
    row.querySelectorAll("[data-stoin-video]").forEach(function (box) {
      box.setAttribute("data-stoin-video", rowPrefix + "video");
      if (values.video) showVideo(box, values.video, values.title || "Video");
    });
    row.querySelectorAll("[data-stoin-when]").forEach(function (part) {
      part.hidden = !part.getAttribute("data-stoin-when").split(" ").some(function (field) { return typeof values[field] === "string" && values[field]; });
    });
    row.querySelectorAll("[data-stoin-set]").forEach(function (element) { applySet(element, values); });
    if (row.classList.contains("stoin-field")) fillField(row, values);
    row.querySelectorAll("a[data-stoin-link]").forEach(function (link) {
      var value = values[link.getAttribute("data-stoin-link")];
      var ok = typeof value === "string" && md.safeHref(value);
      if (ok) link.setAttribute("href", value);
      link.hidden = !ok;
    });
    row.querySelectorAll("[data-stoin-icon]").forEach(function (svg) {
      var field = svg.getAttribute("data-stoin-icon").split(".").pop();
      svg.setAttribute("data-stoin-icon", rowPrefix + field);
      var path = svg.querySelector("path");
      if (path) path.setAttribute("d", iconPath(values[field]));
    });
  }

  // Settings (which way a slider moves, a review's stars), as the build writes them.
  function applySet(element, values) {
    element.getAttribute("data-stoin-set").split(" ").forEach(function (name) {
      var value = typeof values[name] === "string" ? values[name] : "";
      if (!value) element.removeAttribute("data-" + name);
      else if (element.getAttribute("data-" + name) !== value) element.setAttribute("data-" + name, value);
    });
  }

  // One thing a contact form asks, as components/AddedSection.astro draws it. Why (28 Dec 2026): every new field
  // was a one-line box here until a Publish, whatever the owner had picked: a date, a long answer, a list.
  function fillField(row, values) {
    var kind = values.kind || "text", needed = values.required === "yes", choices = String(values.options || "").split("|").map(function (each) { return each.trim(); }).filter(Boolean);
    var now = [kind, needed, choices.join("|")].join("/");
    var label = row.querySelector("label"), words = label && label.querySelector("[data-stoin-key]");
    if (!words || row.getAttribute("data-drawn") === now) return;
    row.setAttribute("data-drawn", now);
    row.className = "stoin-field" + (/^(?:textarea|checkbox|file)$/.test(kind) ? " stoin-contact-wide" : "") + (kind === "checkbox" ? " stoin-field-check" : "");
    label.querySelectorAll("input, textarea, select, .stoin-required").forEach(function (old) { old.remove(); });
    var field = document.createElement(kind === "textarea" || kind === "select" ? kind : "input");
    if (kind === "textarea") field.rows = 5;
    else if (kind === "select") ["Choose…"].concat(choices).forEach(function (choice) { field.add(new Option(choice)); });
    else field.type = kind === "phone" ? "tel" : kind;
    if (kind === "checkbox") label.prepend(field);
    else label.append(field);
    if (!needed || kind === "checkbox") return;
    var star = document.createElement("b");
    star.className = "stoin-required";
    star.textContent = " *";
    words.after(star);
  }

  function fillRows(section, prefix, block) {
    var list = section.querySelector("[data-stoin-items]");
    if (!list) return;
    var blank = list.querySelector("[data-stoin-template]");
    if (!blank) return;
    list.setAttribute("data-stoin-items", prefix + "items");
    var rows = Array.isArray(block.items) ? block.items : [];
    var keep = new Set();
    rows.forEach(function (values) {
      if (!values || typeof values.id !== "string") return;
      keep.add(values.id);
      var row = list.querySelector('[data-stoin-item="' + CSS.escape(values.id) + '"]:not([data-stoin-template])');
      if (!row) {
        row = blank.cloneNode(true);
        row.removeAttribute("data-stoin-template");
        row.hidden = false;
        row.setAttribute("data-stoin-item", values.id);
      }
      list.insertBefore(row, blank);
      fillRow(row, prefix + "items." + values.id + ".", values);
    });
    list.querySelectorAll("[data-stoin-item]:not([data-stoin-template])").forEach(function (row) {
      if (!keep.has(row.getAttribute("data-stoin-item")) && !row.contains(selected)) row.remove();
    });
  }

  var EMPTY = {
    photo: "Your picture goes here. Now pick it.",
    cards: "Your cards go here. Now pick a picture for each one.",
    team: "Your people go here. Now pick their pictures.",
    reviews: "Your reviews go here. Now type the first one.",
    faq: "Your questions go here. Now type the first one.",
    contact: "Your form goes here. Now pick what it asks.",
    map: "Your map goes here. Now type the address.",
  };
  // The same map as src/lib/map.ts. It waits until the typing stops: each change loads a new one.
  var mapTimer = 0;
  function showMap(box, address) {
    var frame = box.querySelector("iframe"), src = "https://www.google.com/maps?q=" + encodeURIComponent(address) + "&output=embed";
    if (!frame || !address || frame.getAttribute("data-asked") === src) return;
    frame.setAttribute("data-asked", src);
    window.clearTimeout(mapTimer);
    mapTimer = window.setTimeout(function () {
      if (frame.getAttribute("src") !== src) frame.setAttribute("src", src);
    }, frame.hasAttribute("data-shown") ? 900 : 0);
    frame.setAttribute("data-shown", "");
  }

  function insideRows(element) {
    return !!element.closest("[data-stoin-items]");
  }

  function fillAdded(section, page, id, block) {
    var prefix = "layout." + page + ".added." + id + ".";
    fillRows(section, prefix, block);
    section.querySelectorAll("[data-stoin-map]").forEach(function (box) { showMap(box, typeof block.address === "string" ? block.address.trim() : ""); });
    [section].concat(Array.from(section.querySelectorAll("[data-stoin-set]"))).forEach(function (element) {
      if (element.hasAttribute("data-stoin-set") && !element.closest("[data-stoin-item]")) applySet(element, block);
    });
    section.querySelectorAll("[data-stoin-key]").forEach(function (element) {
      if (insideRows(element)) return;
      var field = element.getAttribute("data-stoin-key").split(".").pop();
      element.setAttribute("data-stoin-key", prefix + field);
      var value = typeof block[field] === "string" ? block[field] : "";
      if (element !== selected && element.textContent !== value) element.textContent = value;
      element.hidden = value === "";
    });
    section.querySelectorAll("img[data-stoin-image]").forEach(function (image) {
      if (insideRows(image)) return;
      var field = image.getAttribute("data-stoin-image").split(".").pop();
      image.setAttribute("data-stoin-image", prefix + field);
      var value = typeof block[field] === "string" ? block[field] : "";
      var src = draftImages[prefix + field] || (value.indexOf("/images/") === 0 ? value : "");
      if (src && image.getAttribute("src") !== src) image.setAttribute("src", src);
      if (typeof block.photoAlt === "string") image.setAttribute("alt", block.photoAlt);
    });
    // Nothing in it yet: a box where it will be, so the owner sees the place they painted.
    var empty = Array.isArray(block.items) ? !block.items.length : (block.type === "photo" && !block.photo) || (block.type === "map" && !block.address);
    if (empty) section.setAttribute("data-stoin-empty", EMPTY[block.type] || "Your " + block.type + " goes here. Now pick its pictures.");
    else section.removeAttribute("data-stoin-empty");
    section.querySelectorAll("a.button").forEach(function (link) {
      if (typeof block.link === "string" && md.safeHref(block.link)) link.setAttribute("href", block.link);
    });
    section.querySelectorAll("[data-stoin-video]").forEach(function (box) {
      if (insideRows(box)) return;
      var field = box.getAttribute("data-stoin-video").split(".").pop();
      box.setAttribute("data-stoin-video", prefix + field);
      showVideo(box, typeof block[field] === "string" ? block[field] : "", block.title || "Video");
    });
  }

  // Same rules as src/lib/video.ts: YouTube, Vimeo or Loom, in that service's own player.
  function videoEmbed(link) {
    var url = String(link || "").trim();
    var found = url.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/);
    if (found) return "https://www.youtube-nocookie.com/embed/" + found[1];
    found = url.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{1,12})/);
    if (found) return "https://player.vimeo.com/video/" + found[1];
    found = url.match(/^https:\/\/(?:www\.)?loom\.com\/(?:share|embed)\/([0-9a-f]{32})/);
    if (found) return "https://www.loom.com/embed/" + found[1];
    return "";
  }

  function showVideo(box, link, title) {
    var embed = videoEmbed(link);
    var frame = box.querySelector("iframe");
    if (!embed) {
      if (frame) frame.remove();
      if (!box.querySelector(".video-empty")) {
        var note = document.createElement("p");
        note.className = "video-empty";
        note.textContent = "Your video plays here. Paste its YouTube, Vimeo or Loom link in the editor.";
        box.appendChild(note);
      }
      return;
    }
    var empty = box.querySelector(".video-empty");
    if (empty) empty.remove();
    if (!frame) {
      frame = document.createElement("iframe");
      frame.setAttribute("loading", "lazy");
      frame.setAttribute("allow", "autoplay; fullscreen; picture-in-picture; encrypted-media");
      frame.setAttribute("allowfullscreen", "");
      frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      box.appendChild(frame);
    }
    frame.setAttribute("title", title);
    if (frame.getAttribute("src") !== embed) frame.setAttribute("src", embed);
  }

  // A section written on another page (placed.mjs), as it looks there. The published ones are in the
  // page already; one placed in the draft is read from its own page of this editing copy.
  var placedMarkup = {};
  var lastApply = null;
  function placedSection(id, block) {
    var from = block.page + "/" + block.section;
    var existing = document.querySelector('[data-stoin-added][data-stoin-section="' + CSS.escape(id) + '"]');
    if (existing && existing.getAttribute("data-stoin-placed") === from) return existing;
    if (existing) existing.remove();
    if (!(from in placedMarkup)) {
      placedMarkup[from] = null;
      fetch("/_stoin/manifest.json")
        .then(function (response) { return response.json(); })
        .then(function (manifest) {
          var item = manifest.items.find(function (entry) { return entry.key === "layout." + block.page; });
          return fetch(item.pages[0]);
        })
        .then(function (response) { return response.text(); })
        .then(function (html) {
          var page = new DOMParser().parseFromString(html, "text/html");
          page.querySelectorAll('link[rel="stylesheet"]').forEach(function (link) {
            var href = link.getAttribute("href");
            if (!document.querySelector('link[rel="stylesheet"][href="' + CSS.escape(href) + '"]')) document.head.appendChild(document.importNode(link));
          });
          placedMarkup[from] = page.querySelector('[data-stoin-section="' + CSS.escape(block.section) + '"]:not([data-stoin-added])');
          if (placedMarkup[from] && lastApply) receive(lastApply);
        })
        .catch(function () { delete placedMarkup[from]; });
    }
    if (!placedMarkup[from]) return null;
    var section = document.importNode(placedMarkup[from], true);
    section.setAttribute("data-stoin-section", id);
    section.setAttribute("data-stoin-added", "");
    section.setAttribute("data-stoin-type", "placed");
    section.setAttribute("data-stoin-placed", from);
    return section;
  }

  function addedSection(id, block) {
    if (block.type === "placed") return placedSection(id, block);
    var existing = document.querySelector('[data-stoin-added][data-stoin-section="' + CSS.escape(id) + '"]');
    if (existing && existing.getAttribute("data-stoin-type") === block.type) return existing;
    if (existing) existing.remove();
    var sample = template && template.content.querySelector('[data-stoin-sample="' + CSS.escape(block.type) + '"]');
    if (!sample) return null;
    var section = sample.cloneNode(true);
    section.removeAttribute("data-stoin-sample");
    section.setAttribute("data-stoin-section", id);
    section.setAttribute("data-stoin-added", "");
    section.setAttribute("data-stoin-type", block.type);
    return section;
  }

  // How a section looks (its words' side, colours, a photo's share of the row...), as the draft has it.
  // Why (26 Dec 2026): this copy drew the order, the words and the photos, and none of these. An owner who
  // asked "center this" was told it was done, saw nothing change here, and could only find out by publishing.
  // One row per look the editor can set: the attribute the build puts on the section, the values it can
  // hold, and the CSS variables that carry it. A look the editor didn't send is left alone. How a section
  // comes into view ("motion") isn't here: it can't be seen on a page that is already open.
  // The editor plays it instead when the owner picks one ("play" below).
  var COLOUR = /^#[0-9a-f]{6}$/i, NUMBER = /^\d{2,3}$/;
  var LOOKS = {
    align: ["data-align", /^(?:left|center|right)$/],
    background: ["data-background", /^(?:plain|soft|main|dark|extra)$/],
    headingColor: ["data-heading-color", COLOUR, [["--look-heading", "$"]]],
    wordsColor: ["data-words-color", COLOUR, [["--look-words", "$"]]],
    titleColor: ["data-title-color", COLOUR, [["--look-title", "$"]]],
    labelColor: ["data-label-color", COLOUR, [["--look-label", "$"]]],
    labelSize: ["data-label-size", NUMBER, [["--look-label-size", "$px"]]],
    photoWidth: ["data-photo-width", NUMBER, [["--photo-share", "$%"]]],
    photoSide: ["data-photo-side", /^other$/],
    slider: ["data-slider-look", /^(?:left|right|up|down) [123] (?:slow|normal|fast|still)$/],
  };
  function applyLooks(section, id, plan) {
    Object.keys(LOOKS).forEach(function (look) {
      var row = LOOKS[look], chosen = plan[look];
      if (!chosen || typeof chosen !== "object") return;
      var value = chosen[id] === undefined || chosen[id] === null ? "" : String(chosen[id]);
      var now = section.getAttribute(row[0]);
      if (!row[1].test(value)) {
        // "As designed" again. A value of another kind is the page's own attribute, not ours.
        if (now !== null && row[1].test(now)) section.removeAttribute(row[0]);
        return;
      }
      if (now !== value) section.setAttribute(row[0], value);
      (row[2] || []).forEach(function (pair) { section.style.setProperty(pair[0], pair[1].replace("$", value)); });
    });
  }

  // What the owner painted beside a line, or in place of a photo: the same line the build reads
  // (editor/spots.mjs), found on this page. None when its section is off or the line isn't there.
  var SPOT = /^(before|after|instead) (\d{1,2}) ([a-z][\w-]{0,40}) ([\w.-]{1,160})$/;
  function keyedIn(part, key) {
    return Array.prototype.find.call(part.querySelectorAll(keySelector + "," + photoSelector), function (element) {
      return (element.getAttribute("data-stoin-key") || element.getAttribute("data-stoin-image")) === key && !element.closest("[data-stoin-added]");
    });
  }
  // A line's own element: the build wraps the words in a span of ours, which the website doesn't have.
  function holderOf(element) {
    return element.tagName === "SPAN" && element.hasAttribute("data-stoin-key") ? element.parentElement : element;
  }
  function spotAt(text) {
    var found = SPOT.exec(typeof text === "string" ? text : "");
    var part = found && fixedSections.get(found[3]);
    if (!part || part.hidden) return null;
    var line = keyedIn(part, found[4]);
    if (!line) return null;
    var target = holderOf(line);
    for (var level = Number(found[2]); level > 0 && target; level -= 1) target = target.parentElement;
    if (found[1] === "instead" && target && target.parentElement.tagName === "PICTURE") target = target.parentElement;
    return target && target !== part && part.contains(target) ? { how: found[1], node: target } : null;
  }
  function putBeside(section, spot, under) {
    if (section.getAttribute("data-in") !== spot.how) section.setAttribute("data-in", spot.how);
    if (spot.how === "before") {
      if (spot.node.previousElementSibling !== section) spot.node.parentNode.insertBefore(section, spot.node);
      return;
    }
    var above = under.get(spot.node) || spot.node;
    if (above.nextElementSibling !== section) above.parentNode.insertBefore(section, above.nextSibling);
    under.set(spot.node, section);
  }

  function applyLayout(layout) {
    if (!outline || !template) return;
    var page = outline.page;
    var plan = layout && Array.isArray(layout.order) ? layout : { order: publishedOrder, hidden: [], added: {} };
    var hidden = Array.isArray(plan.hidden) ? plan.hidden : [];
    var added = plan.added && typeof plan.added === "object" ? plan.added : {};
    var parent = template.parentNode;
    var keep = new Set(), row = [], under = new Map(), replaced = new Set();
    plan.order.forEach(function (id) {
      var section = fixedSections.get(id);
      if (!section && added[id] && typeof added[id] === "object") {
        section = addedSection(id, added[id]);
        if (section) {
          if (added[id].type !== "placed") fillAdded(section, page, id, added[id]);
          remember(section);
        }
      }
      if (!section) return;
      keep.add(section);
      section.hidden = hidden.indexOf(id) !== -1;
      applyLooks(section, id, plan);
      var spot = !fixedSections.has(id) && added[id] ? spotAt(added[id].spot) : null;
      if (!spot) {
        section.removeAttribute("data-in");
        row.push(section);
        return;
      }
      putBeside(section, spot, under);
      if (spot.how === "instead" && !section.hidden) replaced.add(spot.node);
    });
    document.querySelectorAll("[data-stoin-replaced]").forEach(function (photo) { if (!replaced.has(photo)) photo.removeAttribute("data-stoin-replaced"); });
    replaced.forEach(function (photo) { photo.setAttribute("data-stoin-replaced", ""); });
    // Only what isn't in its place is moved (27 Dec 2026): putting every section in again on each change lost the
    // owner's place on the page and started its videos over.
    var after = template;
    row.reverse().forEach(function (section) {
      var next = section.parentNode === parent ? section.nextElementSibling : null;
      while (next && next !== template && !next.hasAttribute("data-stoin-section")) next = next.nextElementSibling;
      if (next !== after) parent.insertBefore(section, after);
      after = section;
    });
    // Sections no longer in the plan: added ones go, written ones stay hidden until restored.
    document.querySelectorAll("[data-stoin-section]").forEach(function (section) {
      if (keep.has(section)) return;
      if (section.hasAttribute("data-stoin-added")) section.remove();
      else section.hidden = true;
    });
  }

  // Ordered lists (the properties on a page): the draft's order, items not in it hidden. The
  // published order is the page's own, remembered on first use.
  var publishedLists = {};
  function applyLists(lists) {
    document.querySelectorAll("[data-stoin-list]").forEach(function (container) {
      var name = container.getAttribute("data-stoin-list");
      var items = Array.prototype.slice.call(container.querySelectorAll(":scope > [data-stoin-list-item]"));
      if (!publishedLists[name]) {
        publishedLists[name] = items
          .filter(function (item) { return !item.hidden; })
          .map(function (item) { return item.getAttribute("data-stoin-list-item"); });
      }
      var order = Array.isArray(lists[name]) ? lists[name] : publishedLists[name];
      var byId = new Map(items.map(function (item) { return [item.getAttribute("data-stoin-list-item"), item]; }));
      // What follows the items stays after them (a line of small print in the same box).
      var next = items.length ? items[items.length - 1].nextElementSibling : null;
      order.forEach(function (id) {
        var item = byId.get(id);
        if (!item) return;
        item.hidden = false;
        container.insertBefore(item, next);
      });
      items.forEach(function (item) {
        if (order.indexOf(item.getAttribute("data-stoin-list-item")) === -1) {
          item.hidden = true;
          container.insertBefore(item, next);
        }
      });
      // Rows numbered by their place (lib/rows.ts).
      order.forEach(function (id, index) {
        var number = byId.get(id) && byId.get(id).querySelector("[data-stoin-row-number]");
        if (number) number.textContent = (index < 9 ? "0" : "") + (index + 1);
      });
    });
  }

  // The pages that open from each menu link (lib/menu.ts "menu-under": "in-stays", then its pages). The site's own
  // script draws these for visitors; it doesn't run here, so they are drawn from the list's own description.
  var underPages = null;
  function applyMenuUnder(ids) {
    var boxes = document.querySelectorAll("[data-stoin-menu-under]");
    if (!boxes.length || !Array.isArray(ids)) return;
    if (!underPages) {
      underPages = {};
      document.querySelectorAll("template[data-stoin-list-meta]").forEach(function (meta) {
        var list = JSON.parse(meta.getAttribute("data-stoin-list-meta"));
        if (list.list === "menu-under") list.choices.forEach(function (choice) { if (choice.href) underPages[choice.id] = choice; });
      });
    }
    var under = {}, top = "";
    ids.forEach(function (id) {
      if (id.indexOf("in-") === 0) top = id.slice(3);
      else if (top && underPages[id]) (under[top] = under[top] || []).push(underPages[id]);
    });
    boxes.forEach(function (box) {
      var pages = under[box.getAttribute("data-stoin-menu-under")] || [], links = box.querySelector(".menu-under-links");
      box.hidden = !pages.length;
      if (!pages.length) box.open = false;
      links.toggleAttribute("data-many", pages.length > 6);
      links.textContent = "";
      pages.forEach(function (page) {
        var link = document.createElement("a");
        link.setAttribute("href", page.href);
        link.textContent = page.title;
        links.appendChild(link);
      });
    });
  }

  // One wording's size, the same steps as hidden.mjs (sizeCss). On its span, so nothing around it moves.
  var SIZES = { "-2": "0.7em", "-1": "0.84em", 1: "1.2em", 2: "1.45em" };
  function applySizes(sizes) {
    document.querySelectorAll(keySelector).forEach(function (element) {
      var key = element.getAttribute("data-stoin-key");
      // The same entries as editor/look.mjs: a step, "b" for bold, a colour at the end.
      var look = /^(b)?(-?[12])?(#[0-9a-f]{6})?$/i.exec(String(sizes[key] || "")) || [], bold = Boolean(look[1]);
      var size = SIZES[look[2]];
      element.style.removeProperty("font-size");
      element.style.removeProperty("font-weight");
      element.style.removeProperty("color");
      element.toggleAttribute("data-stoin-colored", Boolean(look[3]));
      if (look[3]) element.style.setProperty("color", look[3], "important");
      if (bold) element.style.setProperty("font-weight", "bolder", "important");
      if (!size) return;
      // An added section's key is on the heading itself, not on a span in it, so its step is taken from
      // the heading's own size; as it stands, "em" would mean the text around it.
      if (key.indexOf("layout.") === 0) size = parseFloat(getComputedStyle(element).fontSize) * parseFloat(size) + "px";
      element.style.setProperty("font-size", size, "important");
    });
  }

  function applyHidden(keys) {
    var off = new Set(keys);
    document.querySelectorAll(keySelector + "," + photoSelector).forEach(function (element) {
      element.toggleAttribute("data-stoin-off", off.has(element.getAttribute("data-stoin-key") || element.getAttribute("data-stoin-image")));
    });
  }

  // The whole site's settings (colours, sizes, spacing, fonts), as the draft has them.
  // Why (27 Dec 2026): like a section's looks before 26 Dec, these were saved and said to be done, and this
  // copy stayed the same until a Publish. One row per setting that styles alone can show: the attribute on
  // <html> ("attribute"), or the CSS variables the build sets from it ("variables"; layouts/BaseLayout.astro
  // is where they are made, so a change there is made here too). A setting that changes the page's markup
  // isn't here: its label in the editor says it shows after Publish (integration.mjs).
  var HEX = /^#[0-9a-f]{6}$/i, WORD = /^[a-z]+$/;
  // "names": every variable a row can set, so that undoing it takes them all off again.
  function colour(name) {
    return { takes: HEX, names: [name], variables: function (hex) { var out = {}; out[name] = hex; return out; } };
  }
  var SETTINGS = {
    "site.theme.main": colour("--forest"),
    "site.theme.accent": colour("--clay"),
    "site.openingPhoto": { takes: WORD, attribute: "data-openingphoto" },
    "site.menuWords": { takes: WORD, attribute: "data-menuwords" },
    "site.logoSize": { takes: WORD, attribute: "data-logosize" },
    "site.buttonSize": { takes: WORD, attribute: "data-buttonsize" },
    "site.spacing": { takes: WORD, attribute: "data-spacing" },
    "site.notice": { takes: WORD, shows: ".site-notice" },
  };
  var designed = null, builtRule = null, builtValues = {};
  function applySettings(edits) {
    var html = document.documentElement;
    if (!designed) {
      designed = {};
      Object.keys(SETTINGS).forEach(function (key) {
        var name = SETTINGS[key].attribute;
        if (name) designed[name] = html.getAttribute(name);
      });
    }
    var set = {};
    Object.keys(SETTINGS).forEach(function (key) {
      var row = SETTINGS[key], value = Object.prototype.hasOwnProperty.call(edits, key) ? edits[key] : null;
      if (typeof value !== "string" || !row.takes.test(value)) value = null;
      if (row.attribute) {
        var next = value === null ? designed[row.attribute] : value;
        if (next === null) html.removeAttribute(row.attribute);
        else if (html.getAttribute(row.attribute) !== next) html.setAttribute(row.attribute, next);
      }
      if (row.shows) document.querySelectorAll(row.shows).forEach(function (element) {
        if (!element.hasAttribute("data-stoin-was")) element.setAttribute("data-stoin-was", element.hidden ? "off" : "on");
        element.hidden = value === null ? element.getAttribute("data-stoin-was") === "off" : value !== "shown";
      });
      if (row.variables && value !== null) Object.assign(set, row.variables(value));
      if (row.variables) row.names.forEach(function (name) { if (!(name in set)) set[name] = null; });
    });
    // Written into the build's own rule, not on <html> itself, so the site's styles win over it where they do
    // on the website (the dark look's text colour over the site's own; McBride's header, 27 Dec 2026). A
    // variable nobody changed goes back to what the page was built with.
    if (!builtRule) {
      Array.prototype.forEach.call(document.styleSheets, function (each) {
        if (each.href) return;
        Array.prototype.forEach.call(each.cssRules, function (rule) { if (rule.selectorText === "html:root") builtRule = rule; });
      });
      if (!builtRule) return;
    }
    Object.keys(set).forEach(function (name) {
      if (!(name in builtValues)) builtValues[name] = builtRule.style.getPropertyValue(name);
      var next = set[name] === null ? builtValues[name] : set[name];
      if (next) builtRule.style.setProperty(name, next);
      else builtRule.style.removeProperty(name);
    });
  }

  // ---- Pointing for the editor's words ----------------------------------------------------------
  // Why (Ray, 28 Dec 2026): "I need an ability to paint the location where you want the item to be... The
  // biggest issue is connecting the actions with the locations." The editor asks for one thing at a time
  // ({type: "pick", want}) and the page answers with what the owner showed it:
  //   spot    where something goes: painted by dragging, or one click. Snaps to the nearest place the site can
  //           hold it: between two sections, between two lines of one, or in place of a photo.
  //   photos  which pictures: each photo on the page can be clicked in or out.
  //   part, words, any   the section, the words, or anything at all that a change is for.
  //   mark    free drawing (see "Marks" below): kept as drawn, never turned into a place.
  // What it draws is above the page in a shadow root, so no site's styles reach it.
  var pick = null, layer = null, drawn = null, paint = null, hover = null, spotsCache = null, badges = null, timer = 0;
  var BLUE = "#2563eb";

  function picturesIn(root) {
    var seen = {}, found = [];
    root.querySelectorAll("main img[src^='/images/'], [data-stoin-section] img[src^='/images/']").forEach(function (image) {
      var src = image.getAttribute("src");
      if (seen[src] || !/\.(?:jpe?g|png|webp)$/.test(src) || image.closest("[data-stoin-template], [data-film]")) return;
      seen[src] = true;
      found.push({ src: src, alt: image.getAttribute("alt") || "" });
    });
    return found.slice(0, 80);
  }

  function drawing() {
    if (layer) return drawn;
    layer = document.createElement("div");
    layer.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;z-index:2147483000;pointer-events:none";
    var root = layer.attachShadow({ mode: "open" });
    var style = new CSSStyleSheet();
    style.replaceSync(
      ":host{all:initial}*{box-sizing:border-box;font:600 14px/1.3 system-ui,sans-serif}" +
        ".box{position:absolute;border-radius:8px}" +
        ".line{height:6px;margin-top:-3px;border-radius:3px;background:" + BLUE + ";box-shadow:0 0 0 2px #fff}" +
        ".over{border:3px solid " + BLUE + ";background:rgb(37 99 235/.2);box-shadow:0 0 0 2px #fff}" +
        ".on{border:3px solid " + BLUE + "}" +
        ".paint{border:2px dashed #fff;background:rgb(37 99 235/.32);box-shadow:0 0 0 2px " + BLUE + "}" +
        ".maybe{border:2px dashed " + BLUE + ";box-shadow:0 0 0 1px #fff}" +
        ".on .tag{top:100%;transform:translate(-50%,8px)}" +
        ".tag{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:7px 14px;border-radius:99px;background:" + BLUE + ";color:#fff;white-space:nowrap;box-shadow:0 2px 10px rgb(0 0 0/.3)}" +
        ".tip{position:fixed;left:50%;top:14px;transform:translateX(-50%);max-width:92vw;padding:11px 18px;border-radius:12px;background:#111827;color:#fff;font-size:15px;text-align:center;box-shadow:0 6px 24px rgb(0 0 0/.35)}" +
        ".badge{position:absolute;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#fff;color:" + BLUE + ";border:2px solid " + BLUE + ";font-size:18px;box-shadow:0 2px 8px rgb(0 0 0/.3)}" +
        ".badge.in{background:" + BLUE + ";color:#fff;font-size:15px}",
    );
    root.adoptedStyleSheets = [style];
    drawn = { root: root, tip: document.createElement("div"), marks: document.createElement("div"), paint: document.createElement("div") };
    drawn.tip.className = "tip";
    drawn.tip.setAttribute("role", "status");
    root.append(drawn.marks, drawn.paint, drawn.tip);
    document.documentElement.appendChild(layer);
    return drawn;
  }
  function boxed(kind, x, y, w, h, words) {
    var box = document.createElement("div");
    box.className = "box " + kind;
    box.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + Math.max(0, w) + "px;" + (h === null ? "" : "height:" + Math.max(0, h) + "px");
    if (words) {
      var tag = document.createElement("div");
      tag.className = "tag";
      tag.textContent = words;
      box.appendChild(tag);
    }
    return box;
  }
  // On the page, not the screen: what is drawn scrolls with it.
  function pageBox(element) {
    var box = element.getBoundingClientRect(), base = layer ? layer.getBoundingClientRect() : { left: -window.scrollX, top: -window.scrollY };
    return { x: box.left - base.left, y: box.top - base.top, w: box.width, h: box.height };
  }
  function pointOf(event) {
    var base = layer.getBoundingClientRect();
    return { x: event.clientX - base.left, y: event.clientY - base.top };
  }

  // The page's own sections people see, in order, without the thing being placed.
  function partsNow() {
    return template
      ? Array.prototype.filter.call(template.parentNode.querySelectorAll(":scope > [data-stoin-section]"), function (part) {
          return !part.hidden && part.getAttribute("data-stoin-section") !== pick.skip && part.getBoundingClientRect().height > 0;
        })
      : [];
  }
  function writtenPart(id) {
    return outline && outline.sections.find(function (entry) { return entry.id === id; });
  }
  function inFlow(element) {
    if (/^(?:SCRIPT|STYLE|TEMPLATE|LINK|NOSCRIPT)$/.test(element.tagName) || element.hidden || (pick.skip && element.getAttribute("data-stoin-section") === pick.skip)) return false;
    var style = getComputedStyle(element);
    return style.display !== "none" && style.position !== "absolute" && style.position !== "fixed" && style.float === "none" && element.getBoundingClientRect().height > 0;
  }
  // A line or photo in (or at) this element that the website's build can find again.
  function anchorIn(element, part) {
    if (element.hasAttribute("data-stoin-added")) return null;
    var lines = Array.from(element.querySelectorAll(keySelector + "," + photoSelector));
    if (element.matches(keySelector + "," + photoSelector)) lines.unshift(element);
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i], key = line.getAttribute("data-stoin-key") || line.getAttribute("data-stoin-image");
      // Not a house's own words either: every house page has one design, and those words are only on one of them.
      if (/^(?:layout|post|article|stays)\./.test(key) || line.tagName === "OPTION" || line.closest("[data-stoin-added]")) continue;
      if (isMarkdown(line) && !line.hasAttribute("data-stoin-drawn")) continue;
      if (keyedIn(part, key) !== line) continue;
      for (var up = 0, node = holderOf(line); node && part.contains(node); node = node.parentElement, up += 1) if (node === element) return { up: up, key: key };
    }
    return null;
  }
  var CLOSED = "a,button,form,table,svg,figure,picture,video,iframe,ul,ol,dl,p,h1,h2,h3,h4,h5,h6,blockquote,nav,details,[data-stoin-added]";
  function spotsIn(element, part, id, out) {
    if (element !== part && element.matches(CLOSED)) return;
    var style = getComputedStyle(element), children = Array.from(element.children).filter(inFlow);
    var stacks =
      /^(?:block|flow-root|list-item)$/.test(style.display) ||
      (/flex/.test(style.display) && /^column$/.test(style.flexDirection)) ||
      (/grid/.test(style.display) && style.gridTemplateColumns.trim().split(/\s+/).length === 1 && style.gridAutoFlow.indexOf("column") === -1);
    var inline = children.some(function (child) { return /^(?:inline|contents)$/.test(getComputedStyle(child).display); });
    if (stacks && !inline && !element.matches(CLOSED)) {
      var frame = pageBox(element), left = parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth), right = parseFloat(style.paddingRight) + parseFloat(style.borderRightWidth);
      for (var i = 0; i <= children.length; i += 1) {
        var above = children[i - 1], below = children[i];
        var after = above && anchorIn(above, part), before = !after && below && anchorIn(below, part), at = after || before;
        if (!at) continue;
        var top = above ? pageBox(above) : null, next = below ? pageBox(below) : null;
        out.push({
          y: top && next ? (top.y + top.h + next.y) / 2 : top ? top.y + top.h + 6 : next.y - 6,
          x: frame.x + left, w: frame.w - left - right,
          spot: (after ? "after " : "before ") + at.up + " " + id + " " + at.key, section: id,
          words: ownWords(after ? above : below), under: Boolean(after),
        });
      }
    }
    children.forEach(function (child) { spotsIn(child, part, id, out); });
  }
  function ownWords(element) {
    var heading = element.querySelector("h1,h2,h3,h4");
    return ((heading || element).textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
  }
  function spotsNow() {
    var now = performance.now();
    if (spotsCache && now - spotsCache.at < 350) return spotsCache;
    var parts = partsNow(), rows = [], photosHere = [];
    parts.forEach(function (part, index) {
      var id = part.getAttribute("data-stoin-section"), entry = writtenPart(id), box = pageBox(part);
      var before = index ? parts[index - 1].getAttribute("data-stoin-section") : "";
      // The opening stays first.
      if (index || !(entry && entry.pinned)) rows.push({ y: box.y, x: box.x, w: box.w, after: before, before: id });
      if (index === parts.length - 1) rows.push({ y: box.y + box.h - 3, x: box.x, w: box.w, after: id, before: "" });
      if (pick.between) return;
      if (entry && !entry.live && !part.hasAttribute("data-stoin-added")) spotsIn(part, part, id, rows);
      if (!pick.swap) return;
      part.querySelectorAll(photoSelector).forEach(function (image) {
        var key = image.getAttribute("data-stoin-image"), shape = pageBox(image);
        if (shape.w < 60 || shape.h < 60 || image.closest("[data-stoin-template],[data-film]") || (pick.skip && image.closest('[data-stoin-section="' + CSS.escape(pick.skip) + '"]'))) return;
        // Another picture can go in any photo's place. A slider can't where a link or words lie over it.
        if (pick.name !== "picture" && (/^(?:layout|stays)\./.test(key) || image.closest("a,button") || !entry || entry.live || !entry.background || keyedIn(part, key) !== image)) return;
        photosHere.push({ x: shape.x, y: shape.y, w: shape.w, h: shape.h, photo: key, spot: "instead 0 " + id + " " + key, section: id, words: image.getAttribute("alt") || "" });
      });
    });
    spotsCache = { at: now, rows: rows, photos: photosHere };
    return spotsCache;
  }
  // The place for what they painted, or for the point under the mouse (a box with no size).
  function placeFor(box) {
    var found = spotsNow(), cx = box.x + box.w / 2, cy = box.y + box.h / 2, click = box.w < 1;
    var photo = null;
    found.photos.forEach(function (each) {
      var over = click
        ? cx > each.x && cx < each.x + each.w && cy > each.y + each.h * 0.2 && cy < each.y + each.h * 0.8
        : Math.max(0, Math.min(box.x + box.w, each.x + each.w) - Math.max(box.x, each.x)) * Math.max(0, Math.min(box.y + box.h, each.y + each.h) - Math.max(box.y, each.y)) >
          0.5 * Math.min(each.w * each.h, box.w * box.h) && box.w * box.h > 0.2 * each.w * each.h;
      if (over && (!photo || each.w * each.h < photo.w * photo.h)) photo = each;
    });
    if (photo) return photo;
    var best = null, least = Infinity;
    found.rows.forEach(function (each) {
      var aside = Math.max(0, each.x - cx, cx - each.x - each.w);
      var far = Math.abs(each.y - cy) + aside * 3 + (each.spot ? 0 : 10);
      if (far < least) { least = far; best = each; }
    });
    return best;
  }
  function shapeOf(place, box) {
    var out = { share: "", side: "", shape: "" };
    if (box.w < 1 || place.photo) return out;
    var width = place.w, x = place.x;
    // Between two sections the page's own margins stay.
    if (!place.spot && width > 700) { var edge = Math.min(width * 0.07, 128); x += edge; width -= edge * 2; }
    var share = Math.round((Math.min(box.x + box.w, x + width) - Math.max(box.x, x)) / width * 10) * 10;
    if (share < 90) {
      out.share = String(Math.max(30, share));
      var middle = (box.x + box.w / 2 - x) / width, half = Number(out.share) / 200;
      out.side = Math.abs(middle - 0.5) < 0.08 ? "center" : middle < 0.5 ? "left" : "right";
      if (half > 0.42) out.side = "center";
    }
    var ratio = box.w / Math.max(1, box.h);
    out.shape = ratio > 2.4 ? "banner" : ratio > 1.55 ? "wide" : ratio > 1.15 ? "standard" : ratio > 0.87 ? "square" : "tall";
    return out;
  }
  function showPlace(place, box) {
    drawing().marks.replaceChildren();
    if (!place) return;
    if (place.photo) {
      drawn.marks.append(boxed("over", place.x, place.y, place.w, place.h, pick.title + " here, in place of this photo"));
      return;
    }
    var shape = shapeOf(place, box), part = Number(shape.share || 100) / 100;
    var room = place.w * (1 - part), x = place.x + (shape.side === "left" ? 0 : shape.side === "right" ? room : room / 2);
    drawn.marks.append(boxed("line", x, place.y, place.w * part, null, pick.title + " goes here"));
  }

  function photoUnder(event) {
    return document.elementsFromPoint(event.clientX, event.clientY).find(function (element) { return element.tagName === "IMG" && canPick(element); }) || null;
  }
  function canPick(image) {
    var src = image.getAttribute("src") || "";
    if (!/^(?:\/images\/.*\.(?:jpe?g|png|webp)$|data:image\/)/.test(src) || image.closest("[data-stoin-template],[data-film],header,footer")) return false;
    if (pick.skip && image.closest('[data-stoin-section="' + CSS.escape(pick.skip) + '"]')) return false;
    if (/^data:/.test(src) && !image.hasAttribute("data-stoin-image")) return false;
    var box = image.getBoundingClientRect();
    return box.width > 50 && box.height > 50;
  }
  function drawBadges() {
    if (!pick || pick.want !== "photos") return;
    drawing().marks.replaceChildren();
    document.querySelectorAll("img").forEach(function (image) {
      if (!canPick(image)) return;
      var box = pageBox(image), at = chosenAt(image), mark = document.createElement("div");
      if (at >= 0) drawn.marks.append(boxed("on", box.x, box.y, box.w, box.h));
      mark.className = "badge" + (at >= 0 ? " in" : "");
      mark.textContent = at < 0 ? "+" : pick.many ? String(at + 1) : "✓";
      mark.style.left = box.x + 12 + "px";
      mark.style.top = box.y + 12 + "px";
      drawn.marks.append(mark);
    });
  }
  function chosenAt(image) {
    var src = image.getAttribute("src"), key = image.getAttribute("data-stoin-image");
    return pick.chosen.findIndex(function (each) { return each.value === src || (each.key && each.key === key); });
  }

  // What a change is for: the section, the words, or the smallest thing under the mouse.
  function thingUnder(event) {
    if (pick.want === "links") return linkUnder(event);
    var target = event.target instanceof Element ? event.target : null;
    if (!target) return null;
    var words = pick.want !== "part" && target.closest(keySelector);

    if (words) return { element: words, key: words.getAttribute("data-stoin-key") };
    if (pick.want === "words") return null;
    var photo = pick.want === "any" && document.elementsFromPoint(event.clientX, event.clientY).find(function (element) { return element.matches(photoSelector); });
    if (photo) return { element: photo, key: photo.getAttribute("data-stoin-image"), photo: true };
    var part = target.closest("[data-stoin-section]");
    return part ? { element: part, key: "" } : null;
  }
  // What a link or button on the page is called in the draft ("keys" are the ones the website can send elsewhere):
  // its words' key, or a card's own link, where the whole card is the thing to click.
  function boxesFor(key) {
    var card = key.match(/^(layout\..+\.items)\.([\w-]+)\.link$/);
    var found = card ? matching("[data-stoin-items]", "data-stoin-items", card[1]).map(function (list) { return list.querySelector('[data-stoin-item="' + CSS.escape(card[2]) + '"]'); }) : elementsFor(key).map(function (words) { return words.closest("a"); });
    return found.filter(function (each) { return each && each.getClientRects().length && getComputedStyle(each).visibility !== "hidden"; });
  }
  function linkUnder(event) {
    var found = null;
    pick.keys.forEach(function (key) {
      boxesFor(key).forEach(function (box) { if (!found && box.contains(event.target)) found = { element: box, key: key }; });
    });
    return found;
  }
  function showLinks(thing) {
    pick.over = thing;
    drawing().marks.replaceChildren();
    pick.keys.forEach(function (key) {
      boxesFor(key).forEach(function (element) {
        var box = pageBox(element), on = key === pick.on;
        var mark = boxed(on ? "on" : thing && thing.key === key ? "over" : "maybe", box.x - 4, box.y - 4, box.w + 8, box.h + 8, on ? pick.note : "");
        drawn.marks.append(mark);
        // Where it goes, written under it and never past the edge of the page.
        var tag = mark.firstChild && mark.firstChild.getBoundingClientRect(), over = tag ? Math.max(0, tag.right - document.documentElement.clientWidth + 8) - Math.max(0, 8 - tag.left) : 0;
        if (over) mark.firstChild.style.marginLeft = -over + "px";
      });
    });
  }
  // The colour behind some words, where one colour is: "" over a photo or a fade, where no one can say.
  function behindAt(x, y) {
    var under = document.elementsFromPoint(x, y);
    for (var i = 0; i < under.length; i += 1) {
      if (/^(?:IMG|VIDEO|CANVAS|IFRAME)$/.test(under[i].tagName)) return "";
      var style = getComputedStyle(under[i]);
      if (style.backgroundImage !== "none") return "";
      var color = style.backgroundColor.match(/[\d.]+/g) || [];
      if (color.length >= 3 && (color.length < 4 || Number(color[3]) > 0.9)) return style.backgroundColor;
    }
    return "rgb(255, 255, 255)";
  }

  function showThing(thing) {
    if (pick.want === "links") return showLinks(thing);
    drawing().marks.replaceChildren();
    var on = pick.on && (pick.want === "part" ? document.querySelector('[data-stoin-section="' + CSS.escape(pick.on) + '"]') : elementsFor(pick.on)[0] || matching(photoSelector, "data-stoin-image", pick.on)[0]);
    [[on, "on"], [thing && thing.element !== on ? thing.element : null, "over"]].forEach(function (pair) {
      if (!pair[0]) return;
      var box = pageBox(pair[0]);
      drawn.marks.append(boxed(pair[1], box.x, box.y, box.w, box.h, pair[1] === "over" && pick.want !== "words" && box.h > 140 ? pick.title : ""));
    });
  }

  function setPick(message) {
    var want = /^(?:spot|photos|part|words|any|links|mark)$/.test(message.want) ? message.want : "";
    window.clearInterval(timer);
    paint = null;
    hover = null;
    spotsCache = null;
    if (!want) {
      pick = null;
      document.documentElement.removeAttribute("data-stoin-pick");
      if (layer) layer.remove();
      layer = null;
      return;
    }
    finish(true);
    if (selected) selected.removeAttribute("data-stoin-selected");
    selected = null;
    clearHighlight();
    pick = {
      want: want, name: String(message.name || ""), title: String(message.title || ""), swap: message.swap === true, between: message.between === true,
      skip: typeof message.skip === "string" ? message.skip : "", many: message.many === true, on: typeof message.on === "string" ? message.on : "",
      keys: Array.isArray(message.keys) ? message.keys.filter(function (key) { return typeof key === "string" && /^[\w.-]{1,200}$/.test(key); }) : [], note: String(message.note || ""),
      chosen: Array.isArray(message.chosen) ? message.chosen.filter(function (each) { return each && typeof each.value === "string"; }) : [],
    };
    document.documentElement.setAttribute("data-stoin-pick", want);
    drawing();
    drawn.marks.replaceChildren();
    drawn.paint.replaceChildren();
    var touch = window.matchMedia("(pointer: coarse)").matches;
    drawn.tip.textContent = String((touch && message.tap) || message.say || "");
    drawn.tip.hidden = !drawn.tip.textContent;
    if (want === "photos") {
      drawBadges();
      timer = window.setInterval(drawBadges, 500);
    } else if (want === "links") {
      showLinks(null);
      // The menu stays put while the page scrolls under it.
      timer = window.setInterval(function () { showLinks(pick.over); }, 400);
    } else if (want !== "spot" && want !== "mark") showThing(null);
  }

  function boxOfPaint() {
    return { x: Math.min(paint.from.x, paint.to.x), y: Math.min(paint.from.y, paint.to.y), w: Math.abs(paint.to.x - paint.from.x), h: Math.abs(paint.to.y - paint.from.y) };
  }
  function stop(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  function painting(event) {
    if (event.clientX !== undefined) paint.last = { clientX: event.clientX, clientY: event.clientY };
    paint.to = pointOf(paint.last);
    var box = boxOfPaint();
    if (!paint.on && Math.max(box.w, box.h) < 14) return;
    paint.on = true;
    drawn.paint.replaceChildren(boxed("paint", box.x, box.y, box.w, box.h));
    hover = placeFor(box);
    showPlace(hover, box);
  }

  window.addEventListener("pointerdown", function (event) {
    if (!pick) return;
    // A finger scrolls the page; it places with a tap.
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      if (event.button !== 0) return;
      stop(event);
      if (pick.want === "mark") return startStroke(event);
      if (pick.want !== "spot") return;
      var from = pointOf(event);
      paint = { from: from, to: from, on: false, last: { clientX: event.clientX, clientY: event.clientY } };
      try { document.documentElement.setPointerCapture(event.pointerId); } catch (error) { /* The mouse left already. */ }
      // Painting past the edge of the screen scrolls the page on.
      timer = window.setInterval(function () {
        if (!paint || !paint.on) return;
        var y = paint.last.clientY, by = y < 50 ? -16 : y > window.innerHeight - 50 ? 16 : 0;
        if (!by) return;
        window.scrollBy({ top: by, behavior: "instant" });
        painting({});
      }, 30);
    }
  }, true);
  window.addEventListener("pointermove", function (event) {
    if (!pick) return;
    if (stroke && event.pointerType !== "touch") return drawStroke(event);
    if (paint) return painting(event);
    if (event.pointerType === "touch" || pick.want === "mark") return;
    if (pick.want === "spot") {
      var at = pointOf(event), box = { x: at.x, y: at.y, w: 0, h: 0 };
      hover = placeFor(box);
      showPlace(hover, box);
    } else if (pick.want !== "photos") showThing(thingUnder(event));
  }, true);
  window.addEventListener("pointerup", function (event) {
    if (stroke) {
      stop(event);
      drawStroke(event);
      return endStroke();
    }
    if (!pick || !paint) return;
    stop(event);
    window.clearInterval(timer);
    painting(event);
    var box = paint.on ? boxOfPaint() : { x: paint.to.x, y: paint.to.y, w: 0, h: 0 };
    paint = null;
    chooseSpot(box);
  }, true);
  window.addEventListener("pointercancel", function () {
    if (stroke) endStroke();
    if (!paint) return;
    window.clearInterval(timer);
    paint = null;
    drawn.paint.replaceChildren();
  }, true);
  function chooseSpot(box) {
    var place = placeFor(box);
    drawn.paint.replaceChildren();
    if (!place) return;
    send("spot", Object.assign({
      path: location.pathname, after: place.after || "", before: place.before || "", section: place.section || "", spot: place.spot || "", photo: place.photo || "",
      words: place.words || "", under: place.under === true,
    }, shapeOf(place, box)));
  }
  ["mousedown", "mouseup", "dblclick", "dragstart", "selectstart"].forEach(function (name) {
    window.addEventListener(name, function (event) { if (pick) stop(event); }, true);
  });
  window.addEventListener("click", function (event) {
    if (!pick || forwarding) return;
    stop(event);
    if (pick.want === "mark") {
      // A finger scrolls the page, so it marks with a tap.
      if (event.pointerType !== "touch") return;
      startStroke(event);
      endStroke();
    } else if (pick.want === "spot") {
      // A mouse has answered already, on letting go.
      if (event.pointerType !== "touch") return;
      var at = pointOf(event);
      chooseSpot({ x: at.x, y: at.y, w: 0, h: 0 });
    } else if (pick.want === "photos") {
      var image = photoUnder(event);
      if (image) send("photo", { src: image.getAttribute("src").slice(0, 5) === "data:" ? "" : image.getAttribute("src"), key: image.getAttribute("data-stoin-image") || "", alt: image.getAttribute("alt") || "" });
    } else {
      var thing = thingUnder(event);
      if (!thing) return;
      send("part", {
        section: sectionOf(thing.element), key: thing.key, photo: thing.photo === true, words: ownWords(thing.element),
        color: thing.key && !thing.photo ? getComputedStyle(thing.element).color : "", behind: thing.key && !thing.photo ? behindAt(event.clientX, event.clientY) : "",
        lines: thing.element.querySelectorAll("h1,h2,h3,h4,p,blockquote").length,
        width: thing.photo ? Number(thing.element.getAttribute("width")) || thing.element.naturalWidth : 0,
        height: thing.photo ? Number(thing.element.getAttribute("height")) || thing.element.naturalHeight : 0,
      });
    }
  }, true);
  window.addEventListener("resize", function () { spotsCache = null; });

  // ---- Marks ------------------------------------------------------------------------------------
  // Why (Ray, 28 Dec 2026): "the user goes to a spot on the website and marks it with paint, not with the actual
  // entry... The whole point of this is to be able to explain a concept to a synth like one would explain to a
  // designer." A mark is only pointing. It stays exactly as drawn, there can be several, and nobody is asked
  // what it is on: the page works that out and tells the synth ("seen"), together with what is on the screen.
  var ink = null, stroke = null, marks = [], watching = false, scrolled = 0, MOST_MARKS = 8;

  function inkLayer() {
    if (ink) return ink;
    var host = document.createElement("div");
    host.style.cssText = "position:absolute;top:0;left:0;width:0;height:0;z-index:2147482900;pointer-events:none";
    var root = host.attachShadow({ mode: "open" }), style = new CSSStyleSheet();
    style.replaceSync(
      "svg{position:absolute;top:0;left:0;width:1px;height:1px;overflow:visible}" +
        "path{fill:none;stroke-linecap:round;stroke-linejoin:round}.edge{stroke:#fff;stroke-width:9;opacity:.85}.line{stroke:#e8430f;stroke-width:5}" +
        "circle{fill:#e8430f;stroke:#fff;stroke-width:2}text{fill:#fff;font:700 13px system-ui,sans-serif;text-anchor:middle}" +
        ".flash{position:absolute;border:3px solid #2563eb;border-radius:8px;box-shadow:0 0 0 2px #fff;animation:gone 3s ease-in forwards}" +
        "@keyframes gone{0%,70%{opacity:1}100%{opacity:0}}@keyframes think{to{opacity:.3}}" +
        "@media (prefers-reduced-motion:no-preference){svg.think{animation:think .7s ease-in-out infinite alternate}}",
    );
    root.adoptedStyleSheets = [style];
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    root.append(svg);
    document.documentElement.appendChild(host);
    ink = { host: host, root: root, svg: svg };
    return ink;
  }
  function inkPoint(event) {
    var base = inkLayer().host.getBoundingClientRect();
    return { x: Math.round(event.clientX - base.left), y: Math.round(event.clientY - base.top) };
  }
  function drawMarks() {
    var svg = inkLayer().svg, all = stroke ? marks.concat([{ points: stroke }]) : marks;
    var make = function (name, set) {
      var node = document.createElementNS("http://www.w3.org/2000/svg", name);
      Object.keys(set).forEach(function (key) { node.setAttribute(key, set[key]); });
      svg.append(node);
      return node;
    };
    svg.replaceChildren();
    all.forEach(function (mark, index) {
      var points = mark.points, line = "M" + points.map(function (at) { return at.x + " " + at.y; }).join("L") + (points.length === 1 ? "l.1 0" : "");
      if (points.length === 1) {
        make("circle", { cx: points[0].x, cy: points[0].y, r: 9 });
      } else {
        make("path", { d: line, "class": "edge" });
        make("path", { d: line, "class": "line" });
      }
      // Two or more get a number, the way she names them back.
      if (all.length < 2) return;
      make("circle", { cx: points[0].x, cy: points[0].y, r: 12 });
      make("text", { x: points[0].x, y: points[0].y + 4.5 }).textContent = String(index + 1);
    });
  }
  function startStroke(event) {
    // Drawn while she still works on the last ones: about the next thing.
    if (inkLayer().svg.classList.contains("think")) clearMarks();
    if (marks.length >= MOST_MARKS) return;
    stroke = [inkPoint(event)];
    try { document.documentElement.setPointerCapture(event.pointerId); } catch (error) { /* A tap, or the mouse left already. */ }
    drawMarks();
  }
  function drawStroke(event) {
    (event.getCoalescedEvents && event.getCoalescedEvents().length ? event.getCoalescedEvents() : [event]).forEach(function (each) {
      var at = inkPoint(each), last = stroke[stroke.length - 1];
      if (Math.abs(at.x - last.x) + Math.abs(at.y - last.y) >= 3 && stroke.length < 1500) stroke.push(at);
    });
    drawMarks();
  }
  function endStroke() {
    var points = stroke, box = boundsOf(points);
    stroke = null;
    // A click that shook a little is a dot.
    marks.push({ points: Math.max(box.w, box.h) < 12 ? points.slice(0, 1) : points });
    drawMarks();
    seen("");
  }
  function clearMarks() {
    marks = [];
    stroke = null;
    if (ink) {
      ink.svg.classList.remove("think");
      ink.svg.replaceChildren();
    }
  }
  function boundsOf(points) {
    var xs = points.map(function (at) { return at.x; }), ys = points.map(function (at) { return at.y; });
    var x = Math.min.apply(null, xs), y = Math.min.apply(null, ys);
    return { x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
  }
  function overlap(a, b) {
    return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  }
  // Is this what the mark is on? A mark around things takes what is mostly inside it; a dot, or a mark drawn
  // on something bigger than itself, takes what it sits on.
  function within(box, mark) {
    var x = box.x + box.w / 2, y = box.y + box.h / 2;
    return (x >= mark.x && x <= mark.x + mark.w && y >= mark.y && y <= mark.y + mark.h) || overlap(box, mark) >= 0.5 * box.w * box.h;
  }
  function holds(box, mark) {
    var x = mark.x + mark.w / 2, y = mark.y + mark.h / 2;
    return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
  }
  function shown(element) {
    if (element.closest("[hidden],[data-stoin-template],[data-film],template")) return false;
    var box = element.getBoundingClientRect();
    return box.width > 4 && box.height > 4 && getComputedStyle(element).visibility !== "hidden";
  }
  // The words themselves, not the full width of the block they are in.
  function tight(element) {
    if (element.tagName === "IMG") return pageBox(element);
    var range = document.createRange(), box;
    range.selectNodeContents(element);
    box = range.getBoundingClientRect();
    var whole = pageBox(element), outer = element.getBoundingClientRect();
    return box.width ? { x: whole.x + box.left - outer.left, y: whole.y + box.top - outer.top, w: box.width, h: box.height } : whole;
  }
  // Cards, homes, people: things of one kind beside or below each other. "Which" counts from 1, as people do.
  function cardsUnder(part, mark, dot) {
    var best = null;
    part.querySelectorAll("div,ul,ol,section").forEach(function (list) {
      var cards = Array.from(list.children).filter(function (card) {
        return card.className === list.children[0].className && card.tagName === list.children[0].tagName && card.querySelector("img,h2,h3,h4,blockquote") && shown(card);
      });
      if (cards.length < 2 || cards.length > 24) return;
      var which = [];
      cards.forEach(function (card, index) {
        var box = pageBox(card);
        if (dot ? holds(box, mark) : within(box, mark) || overlap(box, mark) >= 0.3 * box.w * box.h) which.push(index + 1);
      });
      if (!which.length || (best && best.which.length >= which.length)) return;
      best = { which: which, of: cards.length, names: which.slice(0, 8).map(function (at) { return ownWords(cards[at - 1]); }) };
    });
    return best;
  }
  function placeOf(box, swap) {
    var was = pick;
    pick = { want: "mark", name: "slider", title: "", skip: "", between: false, swap: swap };
    spotsCache = null;
    var place = placeFor(box), out = null;
    if (place && Boolean(place.photo) === swap) {
      out = Object.assign({ after: place.after || "", before: place.before || "", section: place.section || "", spot: place.spot || "", words: place.words || "", under: place.under === true }, shapeOf(place, box));
    }
    pick = was;
    spotsCache = null;
    return out;
  }
  function meaning(mark, index) {
    var box = boundsOf(mark.points), dot = mark.points.length === 1, line = !dot && box.h < 26 && box.w > 40;
    // A line is drawn under words, or through them.
    var on = line ? { x: box.x, y: box.y - 18, w: box.w, h: box.h + 20 } : box;
    var things = [], bigger = [];
    document.querySelectorAll(keySelector + "," + photoSelector).forEach(function (element) {
      if (!shown(element)) return;
      var photo = element.matches(photoSelector), at = tight(element);
      var thing = { key: element.getAttribute(photo ? "data-stoin-image" : "data-stoin-key"), photo: photo, words: (photo ? element.getAttribute("alt") || "" : element.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80), section: sectionOf(element), size: at.w * at.h };
      if (!dot && (line ? overlap(at, on) > 0.25 * at.w * Math.min(at.h, 30) : within(at, on))) things.push(thing);
      else if (holds(at, on)) bigger.push(thing);
    });
    if (!things.length) things = bigger.sort(function (a, b) { return a.size - b.size; }).slice(0, 1);
    things.forEach(function (thing) { delete thing.size; });
    var parts = Array.from(document.querySelectorAll("[data-stoin-section]")).filter(function (part) { return shown(part) && !part.parentElement.closest("[data-stoin-section]"); });
    var under = parts.map(function (part) {
      var at = pageBox(part), over = overlap(at, on);
      return { part: part, id: part.getAttribute("data-stoin-section"), here: holds(at, on), over: over, whole: over >= 0.6 * at.w * at.h, much: over >= 0.3 * Math.max(1, on.w * on.h) };
    }).filter(function (each) { return each.here || each.whole || each.much; }).sort(function (a, b) { return Number(b.here) - Number(a.here) || b.over - a.over; });
    var cards = under[0] && cardsUnder(under[0].part, on, dot);
    var edge = !under.length && (document.elementFromPoint(on.x + on.w / 2 - window.scrollX, on.y + on.h / 2 - window.scrollY) || document.body).closest("header,footer");
    var empty = !things.length && !cards;
    // "Here" on empty ground is where they drew. On things it is right below them, and "above" is above them.
    var foot = { x: box.x, y: box.y + box.h, w: 0, h: 0 }, head = { x: box.x, y: box.y, w: 0, h: 0 };
    foot.x = head.x = box.x + box.w / 2;
    // Around a row of cards, "below" is under the whole row, not under the one card the line ends on.
    var row = cards && cards.which.length > 1 && under[0].id, near = parts.map(function (part) { return part.getAttribute("data-stoin-section"); }), at = near.indexOf(row);
    function gap(after, before) { return { after: after || "", before: before || "", section: "", spot: "", words: "", under: false, share: "", side: "", shape: "" }; }
    return {
      n: index + 1, drawn: dot ? "dot" : line ? "line" : "around",
      things: things.slice(0, 24), cards: cards || null, empty: empty,
      sections: under.map(function (each) { return each.id; }).slice(0, 4), whole: under.filter(function (each) { return each.whole; }).map(function (each) { return each.id; }).slice(0, 4),
      edge: edge ? edge.tagName.toLowerCase() : "",
      places: { below: row ? gap(row, near[at + 1]) : placeOf(empty ? box : foot, false), above: row ? gap(near[at - 1], row) : placeOf(empty ? box : head, false), instead: dot || empty ? null : placeOf(box, true) },
    };
  }
  function onScreen() {
    var high = window.innerHeight, middle = "", list = [];
    document.querySelectorAll("[data-stoin-section]").forEach(function (part) {
      if (!shown(part) || part.parentElement.closest("[data-stoin-section]")) return;
      var box = part.getBoundingClientRect(), seen = Math.min(box.bottom, high) - Math.max(box.top, 0);
      if (seen > Math.min(80, box.height * 0.5)) list.push(part.getAttribute("data-stoin-section"));
      if (box.top <= high / 2 && box.bottom >= high / 2) middle = part.getAttribute("data-stoin-section");
    });
    return { on_screen: list.slice(0, 8), middle: middle };
  }
  function seen(id) {
    send("seen", Object.assign({ id: id, path: location.pathname, marks: marks.map(meaning) }, onScreen()));
  }
  // What she changed, shown: brought onto the screen and outlined for a moment.
  function flash(section, key) {
    var found = (key && (elementsFor(key)[0] || matching(photoSelector, "data-stoin-image", key)[0])) || (section && document.querySelector('[data-stoin-section="' + CSS.escape(section) + '"]'));
    if (!found || !shown(found)) return;
    var there = found.getBoundingClientRect(), high = window.innerHeight;
    if (there.top > high * 0.75 || there.bottom < high * 0.25) found.scrollIntoView({ block: there.height > high * 0.9 ? "start" : "center", behavior: "smooth" });
    var mark = document.createElement("div");
    function around() {
      var box = pageBox(found);
      // Inside the edge of a section as wide as the page; around anything smaller, clear of its words.
      var out = box.w < window.innerWidth - 40 ? 10 : -3, edge = 3;
      mark.style.cssText = "left:" + (box.x - out) + "px;top:" + (box.y - out) + "px;width:" + (box.w + 2 * (out - edge)) + "px;height:" + (box.h + 2 * (out - edge)) + "px";
    }
    inkLayer().root.querySelectorAll(".flash").forEach(function (old) { old.remove(); });
    mark.className = "flash";
    around();
    ink.root.append(mark);
    // Something new comes into place first, and its words and pictures give it its height.
    [400, 900, 1500].forEach(function (after) { window.setTimeout(around, after); });
    window.setTimeout(function () { mark.remove(); }, 3100);
  }
  window.addEventListener("scroll", function () {
    // While they talk, what is on the screen is told as it changes: "this part" has no click to go by.
    if (!watching) return;
    window.clearTimeout(scrolled);
    scrolled = window.setTimeout(function () { seen(""); }, 700);
  }, { passive: true });

  // ---- Messages from the editor ---------------------------------------------------------------

  window.addEventListener("message", receive);
  function receive(event) {
    if (event.origin !== parentOrigin || event.source !== window.parent) return;
    var message = event.data;
    if (!message || typeof message !== "object" || message.stoin !== "edit") return;
    if (message.type === "apply") lastApply = event;

    if (message.type === "post") {
      if (!postRoot || !message.post || typeof message.post !== "object") return;
      readonly = message.readonly === true;
      if (readonly) postRoot.setAttribute("data-stoin-readonly", "");
      else postRoot.removeAttribute("data-stoin-readonly");
      renderPost(message.post, typeof message.focus === "string" ? message.focus : "");
    } else if (message.type === "apply") {
      var edits = message.edits;
      if (!edits || typeof edits !== "object" || Array.isArray(edits) || postRoot) return;
      draftImages = message.images && typeof message.images === "object" ? message.images : {};
      var layouts = message.layouts && typeof message.layouts === "object" ? message.layouts : {};
      if (outline) applyLayout(layouts[outline.page]);
      applyLists(message.lists && typeof message.lists === "object" ? message.lists : {});
      if (message.lists) applyMenuUnder(message.lists["menu-under"]);
      applyHidden(Array.isArray(message.hidden) ? message.hidden : []);
      applySettings(edits);
      applySizes(message.sizes && typeof message.sizes === "object" ? message.sizes : {});
      published.forEach(function (text, key) {
        if (key.indexOf("layout.") === 0) return;
        var edited = Object.prototype.hasOwnProperty.call(edits, key) && typeof edits[key] === "string";
        setText(key, edited ? edits[key] : text);
      });
      photos.forEach(function (src, key) {
        if (key.indexOf("layout.") === 0) return;
        var draft = draftImages[key];
        setPhoto(key, typeof draft === "string" && /^(?:data:image\/(?:webp|jpeg|png);|\/images\/)/.test(draft) ? draft : src);
      });
    } else if (message.type === "highlight") {
      if (typeof message.key !== "string") return;
      clearHighlight();
      var matches = elementsFor(message.key);
      matches.forEach(function (element) {
        element.setAttribute("data-stoin-highlight", "");
      });
      if (matches[0]) matches[0].scrollIntoView({ block: "center", behavior: "smooth" });
    } else if (message.type === "highlight-section") {
      if (typeof message.section !== "string") return;
      clearHighlight();
      var section = document.querySelector('[data-stoin-section="' + CSS.escape(message.section) + '"]');
      if (section && !section.hidden) {
        section.setAttribute("data-stoin-highlight", "");
        section.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    } else if (message.type === "where") {
      // What the owner is looking at (the editor's words, 27 Dec 2026): the section in the middle of the
      // screen, where a new one goes, and this page's own photos, so a demo is made of their pictures.
      var middle = window.innerHeight / 2, here = "";
      document.querySelectorAll("[data-stoin-section]").forEach(function (each) {
        if (each.hidden || (each.parentElement && each.parentElement.closest("[data-stoin-section]"))) return;
        if (each.getBoundingClientRect().top <= middle) here = each.getAttribute("data-stoin-section");
      });
      send("here", { section: here, pictures: picturesIn(document) });
    } else if (message.type === "pictures") {
      // The pictures of another page of this site, to pick from without leaving this one.
      if (typeof message.path !== "string" || !/^\/(?!\/)[\w\-./]*$/.test(message.path)) return;
      fetch(message.path)
        .then(function (response) { return response.ok ? response.text() : ""; })
        .then(function (html) { send("pictures", { path: message.path, pictures: picturesIn(new DOMParser().parseFromString(html, "text/html")) }); })
        .catch(function () { send("pictures", { path: message.path, pictures: [] }); });
    } else if (message.type === "pick") {
      setPick(message);
    } else if (message.type === "hello") {
      // The editor started listening after this page said it was ready.
      announce();
    } else if (message.type === "look") {
      seen(String(message.id || ""));
    } else if (message.type === "marks") {
      // "think" while she works on them, then "used" (gone, but not ones drawn meanwhile) or "still" there.
      var working = Boolean(ink && ink.svg.classList.contains("think"));
      if (message.now === "clear" || (message.now === "used" && working)) clearMarks();
      else if (ink) ink.svg.classList.toggle("think", message.now === "think" && marks.length > 0);
    } else if (message.type === "watch") {
      watching = message.on === true;
      if (watching) seen("");
    } else if (message.type === "flash") {
      flash(typeof message.section === "string" ? message.section : "", typeof message.key === "string" ? message.key : "");
    } else if (message.type === "reveal") {
      var shown = typeof message.section === "string" && document.querySelector('[data-stoin-section="' + CSS.escape(message.section) + '"]');
      if (!shown) return;
      var there = shown.getBoundingClientRect();
      if (there.top > window.innerHeight * 0.7 || there.bottom < window.innerHeight * 0.3) shown.scrollIntoView({ block: "center", behavior: "smooth" });
    } else if (message.type === "play") {
      // How a part comes into view, played once here with the website's own code (lib/motion-play.ts).
      var moved = typeof message.section === "string" && document.querySelector('[data-stoin-section="' + CSS.escape(message.section) + '"]');
      if (moved && window.stoinPlaySection) window.stoinPlaySection(moved, String(message.effect || ""));
    } else if (message.type === "clear") {
      finish(false);
      if (selected) selected.removeAttribute("data-stoin-selected");
      selected = null;
      clearHighlight();
    }
  }

  window.addEventListener("pageshow", function (event) {
    if (event.persisted) announce();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

// Pointing (Stoin walkthrough, 2026-12-14). In the walkthrough the owner clicks parts of the page to
// point at them ("make these one slider", "put my photo here") instead of typing over the wording;
// Stoin's walk page turns this on with {type: "mode", mode: "point"}. Links still go to their page.
(function () {
  "use strict";

  var script = document.currentScript;
  var parentOrigin = (script && script.getAttribute("data-parent")) || "https://app.stoin.ai";
  var pointing = false;
  var PARTS = "[data-stoin-section], section, header, footer, nav, figure, aside, article, img";

  var sheet = new CSSStyleSheet();
  sheet.replaceSync(
    "[data-stoin-pointing] [data-stoin-part-hover]{outline:2px dashed rgba(37,99,235,.7)!important;outline-offset:-2px!important;cursor:pointer!important}" +
      "[data-stoin-pointing] [data-stoin-key]:hover{outline:none!important;cursor:pointer!important}" +
      "[data-stoin-pointed]{outline:3px solid #2563eb!important;outline-offset:-3px!important;box-shadow:inset 0 0 0 9999px rgba(37,99,235,.06)!important}",
  );
  document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);

  function send(type, fields) {
    if (window.parent === window) return;
    try {
      window.parent.postMessage(Object.assign({ stoin: "edit", type: type }, fields), parentOrigin);
    } catch (error) {
      // The page keeps working when nobody is listening.
    }
  }

  function partOf(target) {
    var part = target.closest(PARTS);
    // A part as big as the page isn't a part: the nearest block with words in it instead.
    if (!part || part === document.body || part.tagName === "MAIN") {
      part = target.closest("div, p, li, ul, h1, h2, h3, h4") || target;
    }
    return part;
  }

  function keyOf(element) {
    var section = element.getAttribute("data-stoin-section");
    if (section) return "section:" + section;
    var steps = [];
    for (var node = element; node && node !== document.body; node = node.parentElement) {
      var index = 1;
      for (var sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        if (sibling.tagName === node.tagName) index += 1;
      }
      steps.unshift(node.tagName.toLowerCase() + ":" + index);
    }
    return steps.join(">").slice(0, 200);
  }

  function find(key) {
    if (key.indexOf("section:") === 0) {
      return document.querySelector('[data-stoin-section="' + CSS.escape(key.slice(8)) + '"]');
    }
    var node = document.body;
    var steps = key.split(">");
    for (var i = 0; i < steps.length && node; i += 1) {
      var pair = steps[i].split(":");
      var count = 0;
      var next = null;
      for (var child = node.firstElementChild; child; child = child.nextElementSibling) {
        if (child.tagName.toLowerCase() === pair[0]) {
          count += 1;
          if (count === Number(pair[1])) {
            next = child;
            break;
          }
        }
      }
      node = next;
    }
    return node;
  }

  function words(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function labelOf(element) {
    if (element.tagName === "IMG") return "Photo: " + words(element.getAttribute("alt") || "no description").slice(0, 100);
    var heading = element.querySelector("h1, h2, h3, h4");
    var text = words(heading ? heading.textContent : "") || words(element.getAttribute("aria-label"));
    if (!text) {
      var image = element.querySelector("img[alt]");
      text = image ? "Photo: " + words(image.getAttribute("alt")) : words(element.innerText || element.textContent).slice(0, 60);
    }
    return text.slice(0, 120);
  }

  var hovered = null;
  document.addEventListener(
    "mouseover",
    function (event) {
      if (!pointing || !(event.target instanceof Element)) return;
      var part = partOf(event.target);
      if (part === hovered) return;
      if (hovered) hovered.removeAttribute("data-stoin-part-hover");
      hovered = part;
      if (part) part.setAttribute("data-stoin-part-hover", "");
    },
    true,
  );

  // Before the page script's own click (window capture runs first): links are left to it.
  window.addEventListener(
    "click",
    function (event) {
      if (!pointing) return;
      var target = event.target instanceof Element ? event.target : event.target && event.target.parentElement;
      if (!target || target.closest("a[href]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      var part = partOf(target);
      if (!part) return;
      var on = !part.hasAttribute("data-stoin-pointed");
      if (on) part.setAttribute("data-stoin-pointed", "");
      else part.removeAttribute("data-stoin-pointed");
      send("point", {
        path: location.pathname,
        key: keyOf(part),
        label: labelOf(part),
        text: words(part.innerText || part.textContent).slice(0, 300),
        on: on,
      });
    },
    true,
  );

  window.addEventListener("message", function (event) {
    if (event.origin !== parentOrigin || event.source !== window.parent) return;
    var message = event.data;
    if (!message || typeof message !== "object" || message.stoin !== "edit") return;
    if (message.type === "mode") {
      pointing = message.mode === "point";
      if (pointing) document.documentElement.setAttribute("data-stoin-pointing", "");
      else document.documentElement.removeAttribute("data-stoin-pointing");
    } else if (message.type === "pointed" && Array.isArray(message.keys)) {
      document.querySelectorAll("[data-stoin-pointed]").forEach(function (element) {
        element.removeAttribute("data-stoin-pointed");
      });
      message.keys.forEach(function (key) {
        var element = typeof key === "string" ? find(key) : null;
        if (element) element.setAttribute("data-stoin-pointed", "");
      });
    }
  });
})();
