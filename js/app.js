(function () {
  var G = StairGeometry;
  var canvas = document.getElementById("c3d");
  var scene = StairScene.create(canvas);
  var current = null;

  var cmKeys = ["totalRise", "wallLength", "width", "landingLength", "landingWidth", "landingHeight"];

  function field(key) {
    return document.querySelector('[data-key="' + key + '"]');
  }

  function readForm() {
    var base = G.defaultParams();
    Object.keys(base).forEach(function (key) {
      var el = field(key);
      if (!el) return;
      if (el.type === "checkbox") base[key] = el.checked;
      else if (cmKeys.indexOf(key) >= 0) base[key] = Number(el.value) * 10;
      else if (el.tagName === "SELECT") {
        var asNum = Number(el.value);
        base[key] = el.value !== "" && String(asNum) === el.value ? asNum : el.value;
      } else base[key] = el.type === "number" ? Number(el.value) : el.value;
    });
    return base;
  }

  function writeForm(params) {
    Object.keys(params).forEach(function (key) {
      var el = field(key);
      if (!el) return;
      if (el.type === "checkbox") el.checked = !!params[key];
      else if (cmKeys.indexOf(key) >= 0) el.value = String(params[key] / 10);
      else el.value = String(params[key]);
    });
  }

  function fmt(v) { return G.fmt(v); }

  function showReadout(model) {
    var box = document.getElementById("readout");
    if (!model || model.error) {
      box.innerHTML = "";
      return;
    }
    var bits = [
      ["Riser", fmt(model.riser) + " mm"],
      ["Landing step", fmt(model.landingStep) + " mm"],
      ["Going", fmt(model.going) + " mm"],
      ["Pitch", fmt(model.pitchDeg) + "°"],
      ["2R+G", fmt(model.blondel) + " mm"],
      ["Landing", fmt(model.landingHeight) + " mm"],
      ["Upper treads", String(model.upperTreads)],
      ["Lower treads", String(model.lowerTreads)],
      ["Throat", fmt(model.throat) + " mm"],
      ["Open gap", fmt(model.openGap) + " mm"]
    ];
    box.innerHTML = bits.map(function (b) {
      return "<span><b>" + b[0] + "</b> " + b[1] + "</span>";
    }).join("");
  }

  function showWarnings(model) {
    var box = document.getElementById("warnings");
    var err = document.getElementById("error");
    if (!model) return;
    if (model.error) {
      err.hidden = false;
      err.textContent = model.error;
      box.innerHTML = "";
      return;
    }
    err.hidden = true;
    box.innerHTML = model.warnings.map(function (w) {
      return '<p class="' + w.level + '">' + w.text + "</p>";
    }).join("");
  }

  function syncLanding(model) {
    var lockEl = field("landingLock");
    var hEl = field("landingHeight");
    if (!lockEl || !hEl) return;
    var locked = lockEl.checked;
    hEl.disabled = !locked;
    if (!locked && model && !model.error) {
      var cm = Math.round(model.landingHeight) / 10;
      var text = String(cm);
      if (hEl.value !== text) hEl.value = text;
    }
  }

  function sheet(id, pages) {
    var host = document.getElementById(id);
    host.innerHTML = pages.map(function (pg) { return StairDrawings.toSvg(pg); }).join("");
  }

  function activeKey() {
    var el = document.activeElement;
    if (!el || !el.getAttribute) return "";
    if (el.type === "checkbox" || el.type === "range") return "";
    return el.getAttribute("data-key") || "";
  }

  function partsHtml(model) {
    var rows = model.parts.map(function (part) {
      var length = part.lengthMax ? part.length + "–" + part.lengthMax : part.length;
      var thumb = StairDrawings.thumbSvg(part);
      return "<tr><td>" + part.no + "</td><td class='thumb'>" + thumb + "</td><td>" + part.name +
        "</td><td class='note'>" + (part.note || "") + "</td><td>" + part.qty +
        "</td><td>" + part.t + "</td><td>" + part.w + "</td><td>" + length +
        "</td><td>" + part.material + "</td></tr>";
    }).join("");
    var stock = model.stock.map(function (group) {
      var boards = group.boards.map(function (b) { return b.length; }).join(" + ");
      return "<li><b>" + group.section + "</b> mm — " + boards + " mm boards. Offcut " +
        Math.round(group.offcut) + " mm. " + group.names.join("; ") + "</li>";
    }).join("");
    var fix = model.fasteners.map(function (item) {
      return "<li><b>" + item.qty + " × " + item.name + "</b> — " + item.spec + ". " + item.note + "</li>";
    }).join("");
    var bal = "";
    if (model.balusterSchedule.length) {
      bal = "<div class='block'><h2>Baluster lengths</h2><ul>" +
        model.balusterSchedule.map(function (row) {
          return "<li>" + row.length + " mm × " + row.qty + "</li>";
        }).join("") + "</ul></div>";
    }
    document.getElementById("view-parts").innerHTML =
      "<table class='parts-table'><thead><tr><th>No</th><th></th><th>Name</th><th>Note</th><th>Qty</th><th>Thk</th><th>Width</th><th>Length</th><th>Material</th></tr></thead><tbody>" +
      rows + "</tbody></table>" +
      "<div class='block'><h2>Timber to buy</h2><ul>" + stock + "</ul></div>" +
      "<div class='block'><h2>Fixings</h2><ul>" + fix + "</ul></div>" + bal;
  }

  var DEG = Math.PI / 180;
  var PRESETS = {
    corner: { yaw: 45 * DEG, tilt: 30 * DEG },
    wall: { yaw: 16 * DEG, tilt: 22 * DEG },
    above: { yaw: 40 * DEG, tilt: 64 * DEG }
  };
  var viewYaw = PRESETS.corner.yaw;
  var viewTilt = PRESETS.corner.tilt;
  var textScale = 1;
  var dimScale = 1;
  var moves = {};
  var hiddenParts = {};

  function layoutView() {
    return {
      explode: Number(document.getElementById("explode-amount").value) / 100,
      yaw: viewYaw,
      tilt: viewTilt,
      textScale: textScale,
      dimScale: dimScale,
      moves: moves,
      hide: hiddenParts
    };
  }

  function paintSheets() {
    if (!current) return;
    StairDrawings.setView(layoutView());
    current.pages = StairDrawings.build(current.model);
    sheet("view-plan", [current.pages.construction[0]]);
    sheet("view-elevation", [current.pages.construction[1]]);
    sheet("view-section", [current.pages.construction[2]]);
    sheet("view-exploded", current.pages.exploded);
    sheet("view-production", current.pages.production);
  }

  function paintExploded() {
    if (!current) return;
    StairDrawings.setView(layoutView());
    current.pages.exploded = StairDrawings.explodedPages(current.model);
    sheet("view-exploded", current.pages.exploded);
  }

  function paintPicks(model) {
    var box = document.getElementById("part-picks");
    var html = "<p>Show on exploded</p>";
    for (var i = 0; i < model.parts.length; i++) {
      var part = model.parts[i];
      var on = !hiddenParts[String(part.no)];
      html += "<label class='checks'><input type='checkbox' data-part='" + part.no + "'" +
        (on ? " checked" : "") + "> " + part.no + " " + part.name + "</label>";
    }
    box.innerHTML = html;
  }

  function refresh() {
    var model = G.computeStair(readForm());
    showReadout(model);
    showWarnings(model);
    var buttons = document.querySelectorAll(".exports button");
    for (var i = 0; i < buttons.length; i++) buttons[i].disabled = !!model.error;
    if (model.error) {
      current = null;
      return;
    }
    model.hl = activeKey();
    syncLanding(model);
    current = { model: model, pages: null };
    scene.setModel(model);
    scene.setExplode(Number(document.getElementById("explode").value) / 100);
    scene.setHighlight(model.hl);
    paintSheets();
    paintPicks(model);
    partsHtml(model);
  }

  document.getElementById("controls").addEventListener("input", refresh);
  document.getElementById("controls").addEventListener("change", refresh);
  document.getElementById("view-toggles").addEventListener("input", refresh);
  document.getElementById("view-toggles").addEventListener("change", refresh);
  document.getElementById("controls").addEventListener("focusin", refresh);
  document.getElementById("controls").addEventListener("focusout", function () {
    setTimeout(refresh, 0);
  });
  document.getElementById("explode").addEventListener("input", function () {
    scene.setExplode(Number(this.value) / 100);
  });
  document.getElementById("explode-amount").addEventListener("input", paintExploded);
  document.querySelectorAll('input[name="explode-view"]').forEach(function (el) {
    el.addEventListener("change", function () {
      if (!el.checked) return;
      var preset = PRESETS[el.value];
      if (!preset) return;
      viewYaw = preset.yaw;
      viewTilt = preset.tilt;
      paintExploded();
    });
  });
  function readScale(id, outId) {
    var el = document.getElementById(id);
    var v = Math.max(60, Math.min(220, Number(el.value))) / 100;
    document.getElementById(outId).textContent = Math.round(v * 100) + "%";
    return v;
  }
  document.getElementById("text-scale").addEventListener("input", function () {
    textScale = readScale("text-scale", "text-read");
    paintSheets();
  });
  document.getElementById("dim-scale").addEventListener("input", function () {
    dimScale = readScale("dim-scale", "dim-read");
    paintSheets();
  });
  document.getElementById("part-picks").addEventListener("change", function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute) return;
    var no = t.getAttribute("data-part");
    if (!no) return;
    if (t.checked) delete hiddenParts[no];
    else hiddenParts[no] = true;
    paintExploded();
  });
  document.getElementById("reset").addEventListener("click", function () {
    writeForm(G.defaultParams());
    document.getElementById("explode").value = "0";
    document.getElementById("explode-amount").value = "170";
    document.getElementById("text-scale").value = "100";
    document.getElementById("dim-scale").value = "100";
    document.getElementById("text-read").textContent = "100%";
    document.getElementById("dim-read").textContent = "100%";
    var corner = document.querySelector('input[name="explode-view"][value="corner"]');
    if (corner) corner.checked = true;
    viewYaw = PRESETS.corner.yaw;
    viewTilt = PRESETS.corner.tilt;
    textScale = 1;
    dimScale = 1;
    moves = {};
    hiddenParts = {};
    refresh();
    scene.resetView();
  });

  function need() {
    if (!current) return;
    return current;
  }
  document.getElementById("pdf-plan").addEventListener("click", function () {
    var pack = need(); if (!pack) return;
    StairPdf.sheets(pack.pages.construction, "loft-stair-plan.pdf");
  });
  document.getElementById("pdf-exploded").addEventListener("click", function () {
    var pack = need(); if (!pack) return;
    StairPdf.sheets(pack.pages.exploded, "loft-stair-exploded.pdf");
  });
  document.getElementById("pdf-parts").addEventListener("click", function () {
    var pack = need(); if (!pack) return;
    StairPdf.parts(pack.model);
  });
  document.getElementById("pdf-production").addEventListener("click", function () {
    var pack = need(); if (!pack) return;
    StairPdf.sheets(pack.pages.production, "loft-stair-production.pdf");
  });
  document.getElementById("pdf-all").addEventListener("click", function () {
    var pack = need(); if (!pack) return;
    StairPdf.all(pack, scene.capture());
  });

  document.querySelectorAll(".tabs button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tabs button").forEach(function (b) { b.setAttribute("aria-selected", "false"); });
      btn.setAttribute("aria-selected", "true");
      document.querySelectorAll(".stage > section").forEach(function (sec) { sec.hidden = true; });
      document.getElementById(btn.getAttribute("data-tab")).hidden = false;
      var tab = btn.getAttribute("data-tab");
      var drawing = tab === "view-plan" || tab === "view-elevation" || tab === "view-section" || tab === "view-exploded" || tab === "view-production";
      document.getElementById("sheet-tools").hidden = !drawing;
      document.getElementById("explode-only").hidden = tab !== "view-exploded";
      document.getElementById("part-picks").hidden = tab !== "view-exploded";
      scene.resize();
    });
  });

  var SENS = 0.5 * DEG;
  var turnDrag = null;
  var itemDrag = null;

  function clampTilt(t) {
    return Math.max(8 * DEG, Math.min(80 * DEG, t));
  }

  function mmPerPx(svg) {
    var rect = svg.getBoundingClientRect();
    var vb = svg.viewBox && svg.viewBox.baseVal;
    var w = vb && vb.width ? vb.width : 420;
    return w / Math.max(1, rect.width);
  }

  function dragHandle(ev) {
    var node = ev.target;
    if (!node || !node.closest) return null;
    var handle = node.closest("[data-drag]");
    if (!handle || !ev.currentTarget.contains(handle)) return null;
    return handle;
  }

  document.querySelectorAll(".stage > section.sheet").forEach(function (sec) {
    sec.addEventListener("pointerdown", function (ev) {
      if (ev.button !== 0) return;
      var handle = dragHandle(ev);
      if (handle) {
        ev.preventDefault();
        ev.stopPropagation();
        var id = handle.getAttribute("data-id");
        var dragKind = handle.getAttribute("data-drag") || "balloon";
        // dim-v: horizontal only; dim-h: vertical only; dim-num / balloon: free 2D
        var axis = dragKind === "dim-v" ? "x" : dragKind === "dim-h" ? "y" : "xy";
        var origin = moves[id] || { dx: 0, dy: 0 };
        var ox = origin.dx || 0;
        var oy = origin.dy || 0;
        if (axis === "x") oy = 0;
        else if (axis === "y") ox = 0;
        itemDrag = {
          id: id,
          axis: axis,
          pointer: ev.pointerId,
          x: ev.clientX,
          y: ev.clientY,
          ox: ox,
          oy: oy,
          el: handle,
          svg: handle.ownerSVGElement
        };
        handle.classList.add("dragging");
        if (handle.setPointerCapture) handle.setPointerCapture(ev.pointerId);
        return;
      }
      if (sec.id !== "view-exploded") return;
      ev.preventDefault();
      turnDrag = { pointer: ev.pointerId, x: ev.clientX, y: ev.clientY };
      sec.classList.add("turning");
      if (sec.setPointerCapture) sec.setPointerCapture(ev.pointerId);
    });
  });

  document.addEventListener("pointermove", function (ev) {
    if (itemDrag && ev.pointerId === itemDrag.pointer) {
      ev.preventDefault();
      var scale = mmPerPx(itemDrag.svg);
      var dx = itemDrag.ox + (ev.clientX - itemDrag.x) * scale;
      var dy = itemDrag.oy + (ev.clientY - itemDrag.y) * scale;
      if (itemDrag.axis === "x") dy = 0;
      else if (itemDrag.axis === "y") dx = 0;
      itemDrag.el.setAttribute("transform", "translate(" + dx + " " + dy + ")");
      itemDrag.nx = dx;
      itemDrag.ny = dy;
      return;
    }
    if (!turnDrag || ev.pointerId !== turnDrag.pointer) return;
    ev.preventDefault();
    var ddx = ev.clientX - turnDrag.x;
    var ddy = ev.clientY - turnDrag.y;
    turnDrag.x = ev.clientX;
    turnDrag.y = ev.clientY;
    viewYaw += ddx * SENS;
    viewTilt = clampTilt(viewTilt - ddy * SENS);
    paintExploded();
  });

  function endPointer(ev) {
    if (itemDrag && (!ev || ev.pointerId === itemDrag.pointer)) {
      if (Number.isFinite(itemDrag.nx)) {
        var storeDx = itemDrag.nx;
        var storeDy = itemDrag.ny;
        if (itemDrag.axis === "x") storeDy = 0;
        else if (itemDrag.axis === "y") storeDx = 0;
        moves[itemDrag.id] = { dx: storeDx, dy: storeDy };
      }
      itemDrag.el.classList.remove("dragging");
      itemDrag = null;
      paintSheets();
    }
    if (turnDrag && (!ev || ev.pointerId === turnDrag.pointer)) {
      turnDrag = null;
      var host = document.getElementById("view-exploded");
      if (host) host.classList.remove("turning");
    }
  }
  document.addEventListener("pointerup", endPointer);
  document.addEventListener("pointercancel", endPointer);

  writeForm(G.defaultParams());
  refresh();
})();
