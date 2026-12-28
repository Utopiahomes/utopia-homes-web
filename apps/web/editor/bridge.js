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
      "[data-stoin-section][hidden]{display:none!important}" +
      "[data-stoin-list-item][hidden]{display:none!important}" +
      "[data-stoin-post] [data-stoin-key]:empty::before{content:attr(data-placeholder);opacity:.4}" +
      "[data-stoin-post]:not([data-stoin-readonly]) [data-stoin-key]{min-height:1.2em}" +
      "[data-stoin-post] img[data-stoin-image]:not([src]){display:block;width:100%;aspect-ratio:1200/630;background:rgba(127,127,127,.18)}" +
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

  function insideRows(element) {
    return !!element.closest("[data-stoin-items]");
  }

  function fillAdded(section, page, id, block) {
    var prefix = "layout." + page + ".added." + id + ".";
    fillRows(section, prefix, block);
    // Its settings (which way a slider moves, how many pictures across), as the build writes them.
    section.querySelectorAll("[data-stoin-set]").forEach(function (element) {
      element.getAttribute("data-stoin-set").split(" ").forEach(function (name) {
        var value = typeof block[name] === "string" ? block[name] : "";
        if (!value) element.removeAttribute("data-" + name);
        else if (element.getAttribute("data-" + name) !== value) element.setAttribute("data-" + name, value);
      });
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
    section.querySelectorAll("a.button").forEach(function (link) {
      if (typeof block.link === "string" && md.safeHref(block.link)) link.setAttribute("href", block.link);
    });
    section.querySelectorAll("[data-stoin-video]").forEach(function (box) {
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

  function applyLayout(layout) {
    if (!outline || !template) return;
    var page = outline.page;
    var plan = layout && Array.isArray(layout.order) ? layout : { order: publishedOrder, hidden: [], added: {} };
    var hidden = Array.isArray(plan.hidden) ? plan.hidden : [];
    var added = plan.added && typeof plan.added === "object" ? plan.added : {};
    var parent = template.parentNode;
    var keep = new Set();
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
    });
    // Only what isn't in its place is moved (27 Dec 2026): putting every section in again on each change lost the
    // owner's place on the page and started its videos over.
    var after = template;
    Array.from(keep).reverse().forEach(function (section) {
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

  // One wording's size, the same steps as hidden.mjs (sizeCss). On its span, so nothing around it moves.
  var SIZES = { "-2": "0.7em", "-1": "0.84em", 1: "1.2em", 2: "1.45em" };
  function applySizes(sizes) {
    document.querySelectorAll(keySelector).forEach(function (element) {
      var key = element.getAttribute("data-stoin-key");
      // A bold line is "b", or "b" and its step ("b1").
      var look = sizes[key], bold = typeof look === "string";
      var size = SIZES[bold ? look.slice(1) : look];
      element.style.removeProperty("font-size");
      element.style.removeProperty("font-weight");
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
      var seen = {}, pictures = [];
      document.querySelectorAll("main img[src^='/images/']").forEach(function (image) {
        var src = image.getAttribute("src");
        if (seen[src] || !/\.(?:jpe?g|png|webp)$/.test(src) || image.closest("[data-stoin-template], [data-film]")) return;
        seen[src] = true;
        pictures.push({ src: src, alt: image.getAttribute("alt") || "" });
      });
      send("here", { section: here, pictures: pictures.slice(0, 24) });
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
