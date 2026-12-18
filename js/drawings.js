/* Construction, exploded and production sheets. Paper millimetres, y down. */
(function (global) {
  var FMT = function (v) { return global.StairGeometry.fmt(v); };
  var HL = "";
  var TILT_MIN = 8 * Math.PI / 180;
  var TILT_MAX = 80 * Math.PI / 180;
  var DRAW = {
    explode: 1.7,
    yaw: Math.PI / 4,
    tilt: Math.PI / 6,
    textScale: 1,
    dimScale: 1,
    moves: {},
    hide: {}
  };

  function setView(next) {
    if (!next) return;
    if (Number.isFinite(next.explode)) DRAW.explode = Math.max(0, Math.min(5, next.explode));
    if (Number.isFinite(next.yaw)) DRAW.yaw = next.yaw;
    if (Number.isFinite(next.tilt)) DRAW.tilt = Math.max(TILT_MIN, Math.min(TILT_MAX, next.tilt));
    if (Number.isFinite(next.textScale)) DRAW.textScale = Math.max(0.6, Math.min(2.2, next.textScale));
    if (Number.isFinite(next.dimScale)) DRAW.dimScale = Math.max(0.6, Math.min(2.2, next.dimScale));
    if (next.moves) DRAW.moves = next.moves;
    if (next.hide) DRAW.hide = next.hide;
  }

  function hiddenPart(no) {
    return !!(DRAW.hide && no && DRAW.hide[String(no)]);
  }

  function hot(key) {
    if (!key || !HL) return false;
    if (HL === key) return true;
    if ((HL === "landingHeight" || HL === "landingLock" || HL === "risersToLanding") && key === "landingHeight") return true;
    return false;
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function wrap(text, maxChars) {
    var words = String(text).split(" ");
    var lines = [];
    var cur = "";
    for (var i = 0; i < words.length; i++) {
      var next = (cur ? cur + " " : "") + words[i];
      if (next.length > maxChars && cur) {
        lines.push(cur);
        cur = words[i];
      } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function C() {
    return {
      cmds: [],
      line: function (x1, y1, x2, y2, sw, col, dash) {
        this.cmds.push({
          op: "line", x1: x1, y1: y1, x2: x2, y2: y2,
          sw: sw || 0.25, col: col || "#241c16", dash: dash || null
        });
      },
      rect: function (x, y, w, h, sw, stroke, fill) {
        this.cmds.push({ op: "rect", x: x, y: y, w: w, h: h, sw: sw || 0, stroke: stroke || null, fill: fill || null });
      },
      poly: function (pts, sw, stroke, fill) {
        this.cmds.push({ op: "poly", pts: pts, sw: sw || 0.3, stroke: stroke || "#241c16", fill: fill || null });
      },
      text: function (x, y, s, size, align, base, col, rot, role) {
        var scale = role === "raw" ? 1 : role === "dim" ? DRAW.dimScale : DRAW.textScale;
        this.cmds.push({
          op: "text", x: x, y: y, s: String(s), size: (size || 3) * scale,
          align: align || "left", base: base || "mid", col: col || "#241c16",
          rot: rot || 0
        });
      },
      circle: function (x, y, r, sw, stroke, fill) {
        this.cmds.push({ op: "circle", x: x, y: y, r: r, sw: sw || 0.25, stroke: stroke || "#241c16", fill: fill || "#fff" });
      },
      group: function (id, drag, fn) {
        if (typeof drag === "function") {
          fn = drag;
          drag = String(id).indexOf("balloon") === 0 ? "balloon" : "dim";
        }
        var child = C();
        child.sheet = this.sheet;
        fn(child);
        var dragType = drag || "dim";
        var mv = (DRAW.moves && DRAW.moves[id]) || {};
        var dx = mv.dx || 0;
        var dy = mv.dy || 0;
        // Vertical dims only offset left/right; horizontal only up/down.
        // Clear forbidden axis so old free-drag sessions cannot shift ticks along the part.
        // dim-num / balloon stay free 2D.
        if (dragType === "dim-v") dy = 0;
        else if (dragType === "dim-h") dx = 0;
        this.cmds.push({
          op: "group",
          id: id,
          drag: dragType,
          dx: dx,
          dy: dy,
          cmds: child.cmds
        });
      }
    };
  }

  function dimKeyId(c, key) {
    var base = (c.sheet || "sheet") + "-" + (key || "dim");
    if (!c._dimCount) c._dimCount = {};
    c._dimCount[base] = (c._dimCount[base] || 0) + 1;
    return c._dimCount[base] === 1 ? base : base + "-" + c._dimCount[base];
  }

  function makeMap(minX, minY, maxX, maxY, left, top, right, bottom, paperW, paperH) {
    var aw = paperW - left - right;
    var ah = paperH - top - bottom;
    var bw = Math.max(1, maxX - minX);
    var bh = Math.max(1, maxY - minY);
    var scale = Math.min(aw / bw, ah / bh);
    var dw = bw * scale;
    var dh = bh * scale;
    var ox = left + (aw - dw) / 2;
    var oy = top + (ah - dh) / 2;
    return {
      scale: scale,
      p: function (x, y) {
        return [ox + (x - minX) * scale, oy + (maxY - y) * scale];
      }
    };
  }

  function boundsOf(pts, pad) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < pts.length; i++) {
      if (pts[i][0] < minX) minX = pts[i][0];
      if (pts[i][1] < minY) minY = pts[i][1];
      if (pts[i][0] > maxX) maxX = pts[i][0];
      if (pts[i][1] > maxY) maxY = pts[i][1];
    }
    var p = pad || 0;
    return { minX: minX - p, minY: minY - p, maxX: maxX + p, maxY: maxY + p };
  }

  function paperLabel(c, x, y, s, size, align, base, col, rot, role) {
    var scale = role === "dim" ? DRAW.dimScale : DRAW.textScale;
    size = (size || 2.7) * scale;
    var chars = String(s).length;
    var tw = Math.max(size * 1.7, chars * size * 0.56);
    var th = size * 1.3;
    var rx, ry, rw, rh;
    if (rot) {
      rw = th + 1.4;
      rh = tw + 1.6;
      rx = x - rw / 2;
      ry = y - rh / 2;
    } else {
      rw = tw + 1.4;
      rh = th + 0.8;
      rx = x - (align === "center" ? rw / 2 : align === "right" ? rw - 0.5 : 0.3);
      ry = y - (base === "mid" ? rh / 2 : base === "bottom" ? rh - 0.35 : 0.25);
    }
    c.rect(rx, ry, rw, rh, 0, null, "#fffcf7");
    c.text(x, y, s, size, align, base, col, rot || 0, "raw");
  }

  function dimScaleTick() {
    return Math.max(0.85, Math.min(1.7, DRAW.dimScale));
  }

  function dimH(c, x1, x2, y, label, key) {
    var a = Math.min(x1, x2);
    var b = Math.max(x1, x2);
    if (b - a < 0.4) return;
    var id = dimKeyId(c, key);
    c.group(id, "dim-h", function (g) {
      var on = hot(key);
      var col = on ? "#c2410c" : "#1d4e89";
      var tick = dimScaleTick();
      var sw = (on ? 0.55 : 0.22) * tick;
      var ext = (on ? 2.2 : 1.5) * tick;
      g.line(a, y, b, y, sw, col);
      g.line(a, y - ext, a, y + ext, sw, col);
      g.line(b, y - ext, b, y + ext, sw, col);
      var size = on ? 3.4 : 2.7;
      g.group(id + "-num", "dim-num", function (lg) {
        if (b - a < 22) paperLabel(lg, b + 1.6, y, label, size, "left", "mid", col, 0, "dim");
        else paperLabel(lg, (a + b) / 2, y - 1.6, label, size, "center", "bottom", col, 0, "dim");
      });
    });
  }

  function dimV(c, y1, y2, x, label, key) {
    var a = Math.min(y1, y2);
    var b = Math.max(y1, y2);
    if (b - a < 0.4) return;
    var id = dimKeyId(c, key);
    c.group(id, "dim-v", function (g) {
      var on = hot(key);
      var col = on ? "#c2410c" : "#1d4e89";
      var tick = dimScaleTick();
      var sw = (on ? 0.55 : 0.22) * tick;
      var ext = (on ? 2.2 : 1.5) * tick;
      var mid = (a + b) / 2;
      var size = on ? 3.3 : 2.6;
      var gap = Math.min(Math.max(10, String(label).length * size * DRAW.dimScale * 0.62), (b - a) * 0.72);
      if (b - a < gap + 4) {
        g.line(x, a, x, b, sw, col);
        g.group(id + "-num", "dim-num", function (lg) {
          paperLabel(lg, x + 4.2, mid, label, size, "center", "mid", col, 90, "dim");
        });
      } else {
        g.line(x, a, x, mid - gap / 2, sw, col);
        g.line(x, mid + gap / 2, x, b, sw, col);
        g.group(id + "-num", "dim-num", function (lg) {
          paperLabel(lg, x, mid, label, size, "center", "mid", col, 90, "dim");
        });
      }
      g.line(x - ext, a, x + ext, a, sw, col);
      g.line(x - ext, b, x + ext, b, sw, col);
    });
  }

  function stamp(c, w, h, model, sheet) {
    c.rect(0, 0, w, h, 0, null, "#fffcf7");
    c.rect(5, 5, w - 10, h - 10, 0.45, "#241c16", null);
    c.line(5, h - 16, w - 5, h - 16, 0.3, "#241c16");
    var p = model.params;
    var line = "Rise " + FMT(p.totalRise) + "   Wall " + FMT(p.wallLength) + "   Width " + FMT(p.width) +
      "   Landing " + FMT(p.landingLength) + "×" + FMT(p.landingWidth) + " at " + FMT(model.landingHeight) +
      "   Riser " + FMT(model.riser) + "   Going " + FMT(model.going) +
      "   Pitch " + FMT(model.pitchDeg) + "°   2R+G " + FMT(model.blondel);
    c.text(8, h - 10.5, "LOFT STAIR    " + sheet, 3.3, "left", "mid", "#241c16");
    c.text(8, h - 6.4, line, 2.35, "left", "mid", "#5c5148");
    c.text(w - 8, h - 8.2, "mm — dimensions govern", 2.3, "right", "mid", "#5c5148");
  }

  function page(w, h, model, name) {
    var c = C();
    c.sheet = String(name || "sheet").replace(/\s+/g, "");
    stamp(c, w, h, model, name);
    return { w: w, h: h, name: name, cmds: c.cmds, c: c };
  }

  function woodStrip(c, a, b, half, fill) {
    var dx = b[0] - a[0];
    var dy = b[1] - a[1];
    var len = Math.hypot(dx, dy) || 1;
    var px = -dy / len * half;
    var py = dx / len * half;
    c.poly([
      [a[0] + px, a[1] + py],
      [b[0] + px, b[1] + py],
      [b[0] - px, b[1] - py],
      [a[0] - px, a[1] - py]
    ], 0.2, "#6b4a2e", fill);
  }

  function polyMap(c, pts, map, sw, stroke, fill) {
    c.poly(pts.map(function (p) { return map.p(p[0], p[1]); }), sw, stroke, fill);
  }

  function planPage(model) {
    var pg = page(420, 297, model, "Plan");
    var c = pg.c;
    var p = model.params;
    var notes = [
      "Open-riser softwood stair. Lower flight turns 90° onto the landing, then the upper flight runs along the long wall.",
      "Equal risers " + FMT(model.riser) + " mm. Landing after " + p.risersToLanding + " risers. Upper treads " + model.upperTreads + ", lower treads " + model.lowerTreads + ".",
      "Carpentry layout, not a structural design. Confirm the header against the existing loft joists before cutting."
    ];
    var y = 10;
    for (var n = 0; n < notes.length; n++) {
      var lines = wrap(notes[n], 150);
      for (var li = 0; li < lines.length; li++) {
        c.text(10, y, lines[li], 2.45, "left", "top", n < 3 ? "#3f372f" : "#9a3412");
        y += 3.3;
      }
    }
    var top = y + 2;
    var L = p.landingLength;
    var zNose = model.zFirst + p.nosing;
    var pts = [
      [-80, 40],
      [p.wallLength + 120, 40],
      [p.wallLength + 120, -(zNose + 80)],
      [-80, -(zNose + 80)]
    ];
    var b = boundsOf(pts, 0);
    var map = makeMap(b.minX, b.minY, b.maxX, b.maxY, 24, top, 22, 34, 420, 297);

    function planPt(x, z) { return map.p(x, -z); }

    var wallT = 140;
    c.poly([
      planPt(-wallT, -wallT), planPt(p.wallLength + 200, -wallT),
      planPt(p.wallLength + 200, 0), planPt(-wallT, 0)
    ], 0.4, "#8d8880", "#d5d0c8");
    c.poly([
      planPt(-wallT, 0), planPt(0, 0),
      planPt(0, zNose + 80), planPt(-wallT, zNose + 80)
    ], 0.4, "#8d8880", "#d5d0c8");
    c.text(planPt(L + model.upperRun * 0.35, -wallT * 0.45)[0], planPt(L, -wallT * 0.45)[1], "LONG WALL", 2.6, "center", "mid", "#4a453f");
    c.text(planPt(-wallT * 0.45, p.landingWidth * 0.45)[0], planPt(-wallT * 0.45, p.landingWidth * 0.45)[1], "WINDOW", 2.3, "center", "mid", "#4a453f", 90);

    var land = [planPt(0, 0), planPt(L, 0), planPt(L, p.landingWidth), planPt(0, p.landingWidth)];
    c.poly(land, 0.35, "#241c16", "wood");
    if (p.nosing > 0) {
      c.poly([
        planPt(0, p.landingWidth), planPt(L, p.landingWidth),
        planPt(L, p.landingWidth + p.nosing), planPt(0, p.landingWidth + p.nosing)
      ], 0.2, "#241c16", "wood");
    }

    var seat = p.showRisers && p.riserSeat === "top" ? model.spec.riserThick : 0;
    if (seat) {
      c.poly([
        planPt(L, 0), planPt(L + seat, 0), planPt(L + seat, p.landingWidth), planPt(L, p.landingWidth)
      ], 0.2, "#6b4a2e", "wood");
    }
    for (var i = 1; i <= model.upperTreads; i++) {
      var x0 = L + (i - 1) * model.going - p.nosing;
      var x1 = L + i * model.going + seat;
      var quad = [planPt(x0, 0), planPt(x1, 0), planPt(x1, p.width), planPt(x0, p.width)];
      c.poly(quad, 0.35, "#6b4a2e", "wood");
    }
    for (var k = 1; k <= model.lowerTreads; k++) {
      var runNose = (k - 1) * model.going - p.nosing;
      var runBack = k * model.going + seat;
      var zBack = model.zFirst - runBack;
      var zFront = model.zFirst - runNose;
      c.poly([planPt(0, zBack), planPt(L, zBack), planPt(L, zFront), planPt(0, zFront)], 0.35, "#6b4a2e", "wood");
    }

    var headTop = Math.min(planPt(p.wallLength, 0)[1], planPt(p.wallLength, p.width)[1]);
    var headH = Math.abs(planPt(p.wallLength, 0)[1] - planPt(p.wallLength, p.width)[1]);
    c.rect(planPt(p.wallLength, 0)[0], headTop, 4, headH, 0.3, "#241c16", "wood-dark");
    c.text(planPt(p.wallLength, p.width * 0.5)[0] + 7, planPt(p.wallLength, p.width * 0.5)[1], "TO LOFT", 2.5, "left", "mid", "#241c16");
    c.text(planPt(L * 0.5, p.landingWidth * 0.42)[0], planPt(L * 0.5, p.landingWidth * 0.42)[1], "LANDING", 3.2, "center", "bottom", "#241c16");
    c.text(planPt(L * 0.5, p.landingWidth * 0.42)[0], planPt(L * 0.5, p.landingWidth * 0.42)[1] + 3.6, FMT(L) + " × " + FMT(p.landingWidth), 2.5, "center", "top", "#6b4a2e");
    c.text(planPt(L + model.upperRun * 0.5, p.width * 0.28)[0], planPt(L + model.upperRun * 0.5, p.width * 0.28)[1], "UPPER FLIGHT", 2.8, "center", "mid", "#241c16");
    c.text(planPt(L + model.upperRun * 0.5, p.width * 0.28)[0], planPt(L + model.upperRun * 0.5, p.width * 0.28)[1] + 3.4, model.upperTreads + " treads at " + FMT(model.going), 2.3, "center", "top", "#6b4a2e");

    var yBase = planPt(0, zNose)[1] + 7;
    dimH(c, planPt(0, 0)[0], planPt(p.wallLength, 0)[0], yBase + 6, "wall run " + FMT(p.wallLength), "wallLength");
    dimH(c, planPt(0, 0)[0], planPt(L, 0)[0], yBase, "landing " + FMT(L), "landingLength");
    dimH(c, planPt(L, 0)[0], planPt(p.wallLength, 0)[0], yBase, "flight " + FMT(model.upperRun), "wallLength");
    var xRight = planPt(p.wallLength, 0)[0] + 10;
    dimV(c, planPt(p.wallLength, 0)[1], planPt(p.wallLength, p.width)[1], xRight, "width " + FMT(p.width), "width");
    dimV(c, planPt(0, 0)[1], planPt(0, p.landingWidth)[1], planPt(0, 0)[0] - 10, FMT(p.landingWidth), "landingWidth");
    var g0 = planPt(L, p.width)[0];
    var g1 = planPt(L + model.going, p.width)[0];
    dimH(c, g0, g1, planPt(L, p.width)[1] - 4, "going " + FMT(model.going), "wallLength");
    dimV(c, planPt(L, p.landingWidth)[1], planPt(L, model.zFirst)[1], planPt(L, 0)[0] + 8, FMT(model.lowerRun), "landingWidth");
    c.text(12, 297 - 20, "Plan, looking down. Scale about 1:" + Math.max(1, Math.round(1 / map.scale)) + ". Uphill of the upper flight is to the right. Dimensions in mm.", 2.4, "left", "top", "#6b6258");
    return pg;
  }

  function riserSpan(yBelow, rise, tread, seat, hasStepBelow) {
    if (seat === "top" || !hasStepBelow) return [yBelow, yBelow + rise - tread];
    return [yBelow - tread, yBelow - tread + rise];
  }

  function elevationPage(model) {
    var pg = page(420, 297, model, "Elevations");
    var c = pg.c;
    var p = model.params;
    c.text(10, 11, "Upper flight, seen from the room. Uphill to the right.", 2.7, "left", "top", "#3f372f");

    var upPts = model.upper.pts.map(function (pt) { return [p.landingLength + pt[0], pt[1]]; });
    var fitU = upPts.concat([
      [0, 0], [p.wallLength + 240, 0], [p.wallLength + 240, p.totalRise + 40],
      [p.landingLength, model.landingHeight], [0, model.landingHeight]
    ]);
    if (model.handrail) {
      fitU.push([model.handrail.from[0], model.handrail.from[1] + model.handrail.height]);
      fitU.push([model.handrail.to[0] + 40, model.handrail.to[1] + model.handrail.height]);
      for (var ni = 0; ni < model.newels.length; ni++) {
        var nw0 = model.newels[ni];
        fitU.push([nw0.x - 50, nw0.y]);
        fitU.push([nw0.x + 50, nw0.y + nw0.h + 20]);
      }
    }
    var ub = boundsOf(fitU, 50);
    var mapU = makeMap(ub.minX, ub.minY, ub.maxX, ub.maxY, 32, 20, 18, 158, 420, 297);
    c.poly([
      mapU.p(0, 0), mapU.p(p.landingLength, 0),
      mapU.p(p.landingLength, model.landingHeight), mapU.p(0, model.landingHeight)
    ], 0.3, "#241c16", "wood");
    polyMap(c, upPts, mapU, 0.35, "#6b4a2e", "wood-dark");
    var seatU = p.showRisers && p.riserSeat === "top" ? model.spec.riserThick : 0;
    if (p.showRisers) {
      for (var ri = 1; ri <= model.upperTreads; ri++) {
        var rx = p.landingLength + (ri - 1) * model.going;
        var spanU = riserSpan(model.landingHeight + (ri - 1) * model.riser, model.riser, p.treadThickness, p.riserSeat, true);
        c.poly([
          mapU.p(rx, spanU[0]), mapU.p(rx + model.spec.riserThick, spanU[0]),
          mapU.p(rx + model.spec.riserThick, spanU[1]), mapU.p(rx, spanU[1])
        ], 0.3, "#6b4a2e", "wood");
      }
    }
    for (var i = 1; i <= model.upperTreads; i++) {
      var x0 = p.landingLength + (i - 1) * model.going - p.nosing;
      var x1 = p.landingLength + i * model.going + seatU;
      var yTop = model.landingHeight + i * model.riser;
      c.poly([
        mapU.p(x0, yTop - p.treadThickness), mapU.p(x1, yTop - p.treadThickness),
        mapU.p(x1, yTop), mapU.p(x0, yTop)
      ], 0.25, "#241c16", "wood");
    }
    c.poly([
      mapU.p(p.wallLength, model.headerBottom),
      mapU.p(p.wallLength + 50, model.headerBottom),
      mapU.p(p.wallLength + 50, model.headerTop),
      mapU.p(p.wallLength, model.headerTop)
    ], 0.3, "#241c16", "wood-dark");
    c.line(mapU.p(0, 0)[0], mapU.p(0, 0)[1], mapU.p(p.wallLength + 200, 0)[0], mapU.p(p.wallLength + 200, 0)[1], 0.4, "#241c16");
    c.line(mapU.p(p.wallLength, p.totalRise)[0], mapU.p(p.wallLength, p.totalRise)[1], mapU.p(p.wallLength + 200, p.totalRise)[0], mapU.p(p.wallLength + 200, p.totalRise)[1], 0.45, "#241c16");
    c.text(mapU.p(p.wallLength + 60, p.totalRise)[0], mapU.p(p.wallLength + 60, p.totalRise)[1] - 2, "LOFT FLOOR", 2.4, "left", "bottom", "#6b6258");
    c.text(mapU.p(p.landingLength * 0.5, model.landingHeight * 0.45)[0], mapU.p(p.landingLength * 0.5, model.landingHeight * 0.45)[1], "LANDING", 2.6, "center", "mid", "#241c16");

    if (model.handrail) {
      for (var bv = 0; bv < model.visuals.length; bv++) {
        var stick = model.visuals[bv];
        if (stick.partId !== "B1" || stick.kind !== "box") continue;
        var sx = stick.min[0] + stick.size[0] / 2;
        var sy = stick.min[1];
        woodStrip(c, mapU.p(sx, sy), mapU.p(sx, sy + stick.size[1]), 0.7, "wood");
      }
      var rf = model.handrail.from;
      var rt = model.handrail.to;
      woodStrip(c, mapU.p(rf[0], rf[1]), mapU.p(rt[0], rt[1]), 1.5, "wood-dark");
      for (var nb = 0; nb < model.newels.length; nb++) {
        var nw = model.newels[nb];
        c.poly([
          mapU.p(nw.x - 45, nw.y), mapU.p(nw.x + 45, nw.y),
          mapU.p(nw.x + 45, nw.y + nw.h), mapU.p(nw.x - 45, nw.y + nw.h)
        ], 0.3, "#5c4632", "wood-dark");
      }
    }
    var ang = model.pitchDeg * Math.PI / 180;
    var ax = p.landingLength + model.going * 6;
    var ay = model.landingHeight + model.riser * 5;
    var arcR = 180;
    var prev = mapU.p(ax + arcR, ay);
    for (var ai = 1; ai <= 8; ai++) {
      var aa = ang * ai / 8;
      var nxt = mapU.p(ax + Math.cos(aa) * arcR, ay + Math.sin(aa) * arcR);
      c.line(prev[0], prev[1], nxt[0], nxt[1], 0.25, "#1d4e89");
      prev = nxt;
    }
    c.text(mapU.p(ax + arcR * 0.75, ay + 28)[0], mapU.p(ax + arcR * 0.75, ay + 28)[1], FMT(model.pitchDeg) + "°", 2.8, "left", "bottom", "#1d4e89");

    dimV(c, mapU.p(0, 0)[1], mapU.p(0, p.totalRise)[1], 13, FMT(p.totalRise), "totalRise");
    dimV(c, mapU.p(0, 0)[1], mapU.p(0, model.landingHeight)[1], 24, FMT(model.landingHeight), "landingHeight");
    dimV(c,
      mapU.p(p.landingLength * 0.34, model.landingHeight)[1],
      mapU.p(p.landingLength * 0.34, model.landingHeight + model.riser)[1],
      mapU.p(p.landingLength * 0.34, 0)[0],
      "riser " + FMT(model.riser),
      "totalRisers");
    dimH(c, mapU.p(0, 0)[0], mapU.p(p.wallLength, 0)[0], mapU.p(0, 0)[1] + 8, "wall run " + FMT(p.wallLength), "wallLength");

    c.text(10, 152, "Lower flight, uphill to the right, toward the landing.", 2.7, "left", "top", "#3f372f");
    var lowPts = model.lower.pts.slice();
    var landW = 280;
    var extras = [[-40, -20], [model.lower.runTop + landW + 40, 0], [model.lower.runTop + landW + 40, model.landingHeight], [model.lower.runTop, model.landingHeight]];
    var lb = boundsOf(lowPts.concat(extras), 40);
    var mapL = makeMap(lb.minX, lb.minY, lb.maxX, lb.maxY, 22, 162, 28, 32, 420, 297);
    c.poly([
      mapL.p(model.lower.runTop, 0), mapL.p(model.lower.runTop + landW, 0),
      mapL.p(model.lower.runTop + landW, model.landingHeight), mapL.p(model.lower.runTop, model.landingHeight)
    ], 0.3, "#241c16", "wood");
    polyMap(c, lowPts, mapL, 0.35, "#6b4a2e", "wood-dark");
    var seatL = p.showRisers && p.riserSeat === "top" ? model.spec.riserThick : 0;
    if (p.showRisers) {
      for (var rj = 1; rj <= model.lowerTreads; rj++) {
        var rr = (rj - 1) * model.going;
        var spanL = riserSpan((rj - 1) * model.riser, model.riser, p.treadThickness, p.riserSeat, rj > 1);
        c.poly([
          mapL.p(rr, spanL[0]), mapL.p(rr + model.spec.riserThick, spanL[0]),
          mapL.p(rr + model.spec.riserThick, spanL[1]), mapL.p(rr, spanL[1])
        ], 0.3, "#6b4a2e", "wood");
      }
      var landRun = model.lowerTreads * model.going;
      var spanLand = riserSpan(model.lowerTreads * model.riser, model.landingStep, p.treadThickness, p.riserSeat, model.lowerTreads >= 1);
      c.poly([
        mapL.p(landRun, spanLand[0]), mapL.p(landRun + model.spec.riserThick, spanLand[0]),
        mapL.p(landRun + model.spec.riserThick, spanLand[1]), mapL.p(landRun, spanLand[1])
      ], 0.3, "#6b4a2e", "wood");
    }
    for (var t = 1; t <= model.lowerTreads; t++) {
      var a = (t - 1) * model.going - p.nosing;
      var b2 = t * model.going + seatL;
      var yt = t * model.riser;
      c.poly([
        mapL.p(a, yt - p.treadThickness), mapL.p(b2, yt - p.treadThickness),
        mapL.p(b2, yt), mapL.p(a, yt)
      ], 0.25, "#241c16", "wood");
    }
    c.line(mapL.p(-40, 0)[0], mapL.p(-40, 0)[1], mapL.p(model.lower.runTop + landW, 0)[0], mapL.p(model.lower.runTop + landW, 0)[1], 0.4, "#241c16");
    c.text(mapL.p(model.lower.runTop + landW * 0.5, model.landingHeight * 0.5)[0], mapL.p(model.lower.runTop + landW * 0.5, model.landingHeight * 0.5)[1], "landing", 2.5, "center", "mid", "#241c16");
    dimH(c, mapL.p(0, 0)[0], mapL.p(model.lower.runTop, 0)[0], mapL.p(0, 0)[1] + 8, FMT(model.lowerRun), "landingWidth");
    dimV(c, mapL.p(0, 0)[1], mapL.p(0, model.landingHeight)[1], mapL.p(model.lower.runTop + landW, 0)[0] + 10, FMT(model.landingHeight), "landingHeight");
    if (Math.abs(model.landingStep - model.riser) > 1) {
      var stepY = model.lowerTreads * model.riser;
      dimV(c, mapL.p(model.lower.runTop, stepY)[1], mapL.p(model.lower.runTop, model.landingHeight)[1], mapL.p(0, 0)[0] - 8, "landing step " + FMT(model.landingStep), "landingHeight");
    }
    if (model.lower.foot) {
      dimH(c, mapL.p(model.lower.foot.run0, 0)[0], mapL.p(model.lower.foot.run1, 0)[0], mapL.p(0, 0)[1] + 16, "foot " + FMT(model.lower.foot.length), "stringerWidth");
    }
    return pg;
  }

  function sectionPage(model) {
    var pg = page(420, 297, model, "Section");
    var c = pg.c;
    var g = model.going;
    var r = model.riser;
    var t = model.params.treadThickness;
    var nose = model.params.nosing;
    var throat = model.upper.throat;
    var board = model.params.stringerWidth;
    var rt = model.spec.riserThick;
    var onTread = model.params.showRisers && model.params.riserSeat === "top";
    c.text(10, 11, "Two separate drawings. They are different cuts, so they are not joined.", 2.6, "left", "top", "#3f372f");

    var hyp = Math.hypot(g, r);
    var pxu = r / hyp;
    var pyu = -g / hyp;
    var ux = g / hyp;
    var uy = r / hyp;
    var ibx = g + throat * pxu;
    var iby = 0 + throat * pyu;
    function alongBottom(dist) {
      return [ibx + dist * ux, iby + dist * uy];
    }
    var profile = [[0, -r], [0, 0], [g, 0], [g, r]];
    var b0 = alongBottom(-hyp);
    var b1 = alongBottom(hyp * 1.6);
    var detailPts = profile.concat([b1, b0, [-nose - 30, r + 40], [g + rt + 30, -r]]);
    var db = boundsOf(detailPts, 36);
    /* Top band only. The cross section owns the lower half of the sheet. */
    var map = makeMap(db.minX, db.minY, db.maxX, db.maxY, 30, 20, 178, 158, 420, 297);

    /* Detail coords: tread underside on the notch at y=0, walking face at y=t.
       Do not reuse elevation riserSpan(yBelow=walking); y=0 here is tread bottom. */
    var treadBack = onTread ? g + rt : g;
    c.poly([b0, profile[0], profile[1], profile[2], profile[3], b1].map(function (pt) { return map.p(pt[0], pt[1]); }), 0.4, "#6b4a2e", "wood-dark");
    if (model.params.showRisers) {
      // top: stand on this tread (y=t) up to next underside (y=r); bottom: full rise y=0..r
      var ry0 = onTread ? t : 0;
      var ry1 = r;
      c.poly([
        map.p(g, ry0), map.p(g + rt, ry0), map.p(g + rt, ry1), map.p(g, ry1)
      ], 0.35, "#6b4a2e", "wood");
    }
    c.poly([
      map.p(-nose, 0), map.p(treadBack, 0), map.p(treadBack, t), map.p(-nose, t)
    ], 0.35, "#241c16", "wood");
    c.line(map.p(-g * 0.3, t - r)[0], map.p(-g * 0.3, t - r)[1], map.p(0, t - r)[0], map.p(0, t - r)[1], 0.25, "#8a8178");

    var goingY = map.p(0, r - 8)[1];
    dimH(c, map.p(0, r)[0], map.p(g, r)[0], goingY, "going " + FMT(g), "wallLength");
    dimV(c, map.p(g + rt + 6, 0)[1], map.p(g + rt + 6, r)[1], map.p(g + rt, 0)[0] + 9, "riser " + FMT(r), "totalRisers");
    dimV(c, map.p(-nose, 0)[1], map.p(-nose, t)[1], map.p(-nose, 0)[0] - 8, FMT(t), "treadThickness");
    dimH(c, map.p(-nose, t)[0], map.p(0, t)[0], map.p(-nose, t)[1] - 6, "nose " + FMT(nose), "nosing");

    var inner = map.p(g, 0);
    var foot = map.p(ibx, iby);
    c.line(inner[0], inner[1], foot[0], foot[1], 0.25, "#9a3412");
    var throatAt = map.p(ibx + pxu * 36, iby + pyu * 36);
    paperLabel(c, throatAt[0], throatAt[1], "throat " + FMT(throat), 2.5, "center", "mid", "#9a3412", 0);
    paperLabel(c, map.p(g * 0.42, t * 0.5)[0], map.p(g * 0.42, t * 0.5)[1], "tread", 2.5, "center", "mid", "#241c16", 0);

    var nx = 252;
    var ny = 20;
    c.text(nx, ny, "Side of one step", 3.2, "left", "top", "#241c16");
    var seatNote = !model.params.showRisers
      ? "Open riser. No riser board."
      : (onTread
        ? "Riser stands on the lower tread. Tread runs back to the inner face of the riser."
        : "Riser is fixed under the upper tread and continues down to the underside of the tread below.");
    var facts = [
      "Board " + FMT(model.params.stringerThick) + " × " + FMT(board) + " mm",
      "Notch depth about " + FMT(model.notchPerp) + " mm",
      "Throat " + FMT(throat) + " mm (keep at least 90)",
      "Pitch " + FMT(model.pitchDeg) + "°",
      "Plumb cut off the slope " + FMT(90 - model.pitchDeg) + "°",
      "Level cut off the slope " + FMT(model.pitchDeg) + "°",
      "Tread " + FMT(t) + " × " + FMT(model.treadDepth) + " mm",
      "Open gap " + FMT(model.openGap) + " mm",
      "First support " + FMT(r - t) + " mm, then full risers",
      model.params.stringerCount + " stringers under each flight"
    ];
    var fy = ny + 6;
    var seatLines = wrap(seatNote, 42);
    for (var sl = 0; sl < seatLines.length; sl++) {
      c.text(nx, fy, seatLines[sl], 2.5, "left", "top", "#3f372f");
      fy += 3.6;
    }
    fy += 1.5;
    for (var i = 0; i < facts.length; i++) {
      c.text(nx, fy, facts[i], 2.55, "left", "top", "#3f372f");
      fy += 4.1;
    }

    c.line(10, 150, 410, 150, 0.25, "#d9cdb8");
    c.text(10, 156, "Cross section through a tread, looking along the flight. Stringer depth below the tread changes along the stair.", 2.5, "left", "top", "#3f372f");

    var W = model.params.width;
    var st = model.params.stringerThick;
    var positions = [0];
    if (model.params.stringerCount === 3) positions.push((W - st) / 2);
    positions.push(W - st);
    var hang = 160;
    var secPts = [[-70, t + 55], [W + 50, -hang - 24]];
    var sb = boundsOf(secPts, 8);
    var mapS = makeMap(sb.minX, sb.minY, sb.maxX, sb.maxY, 28, 172, 150, 26, 420, 297);
    c.poly([mapS.p(0, 0), mapS.p(W, 0), mapS.p(W, t), mapS.p(0, t)], 0.35, "#241c16", "wood");
    for (var s = 0; s < positions.length; s++) {
      var x = positions[s];
      c.poly([
        mapS.p(x, -hang), mapS.p(x + st, -hang), mapS.p(x + st, 0), mapS.p(x, 0)
      ], 0.3, "#6b4a2e", "wood-dark");
    }
    dimH(c, mapS.p(0, t)[0], mapS.p(W, t)[0], mapS.p(0, t)[1] - 7, "width " + FMT(W), "width");
    dimV(c, mapS.p(0, 0)[1], mapS.p(0, t)[1], mapS.p(0, 0)[0] - 8, FMT(t), "treadThickness");
    c.text(288, 186, model.params.stringerCount + " stringers under the tread", 2.6, "left", "top", "#241c16");
    c.text(288, 192, "The hang drawn here is diagrammatic.", 2.4, "left", "top", "#6b6258");
    c.text(288, 197, "The real depth follows the notch above.", 2.4, "left", "top", "#6b6258");
    return pg;
  }

  function pWidth(model) { return model.params.width; }

  function hexMix(hex, light) {
    var h = hex.replace("#", "");
    var r = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(0, 2), 16) * light)));
    var g = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(2, 4), 16) * light)));
    var b = Math.max(0, Math.min(255, Math.round(parseInt(h.slice(4, 6), 16) * light)));
    function byte(v) { return v.toString(16).padStart(2, "0"); }
    return "#" + byte(r) + byte(g) + byte(b);
  }

  function faceShade(pts, base) {
    var a = pts[0];
    var b = pts[Math.min(1, pts.length - 1)];
    var c = pts[Math.min(2, pts.length - 1)];
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var len = Math.hypot(nx, ny, nz) || 1;
    var nd = Math.abs(nx * 0.3 + ny * 0.86 + nz * 0.42) / len;
    return nd > 0.55 ? "wood" : "wood-dark";
  }

  function explodedPage(model) {
    var pg = page(420, 297, model, "Exploded view");
    var c = pg.c;
    c.text(10, 11, "Parts pulled apart. Each circled number is that part's number in the parts list. Dashed lines show where it fits. Drag the picture to turn and tilt. Drag a number to move it. Corner, Along the wall and From above are the standard views. Pull separates the parts.", 2.45, "left", "top", "#3f372f");
    var G = global.StairGeometry;
    var factor = DRAW.explode;
    var yaw = DRAW.yaw;
    var cs = Math.cos(DRAW.tilt);
    var sn = Math.sin(DRAW.tilt);
    var s2 = Math.SQRT2;
    function iso(p) {
      var xr = p[0] * Math.cos(yaw) - p[2] * Math.sin(yaw);
      var zr = p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw);
      return [xr * cs * s2, p[1] + zr * sn * s2];
    }
    var painted = [];
    var guides = [];
    var marks = [];
    var all = [];
    for (var i = 0; i < model.visuals.length; i++) {
      var v = model.visuals[i];
      if (hiddenPart(v.partNo)) continue;
      var faces = G.visualFaces(v, factor);
      for (var f = 0; f < faces.length; f++) {
        var face = faces[f];
        var cx = 0, cy = 0, cz = 0;
        for (var p = 0; p < face.length; p++) {
          cx += face[p][0];
          cy += face[p][1];
          cz += face[p][2];
          all.push(iso(face[p]));
        }
        var n = face.length || 1;
        painted.push({
          pts: face,
          fill: faceShade(face, v.color || "#c4a574"),
          depth: (cx * Math.cos(yaw) + cz * Math.sin(yaw)) / n + cy / n * 0.15
        });
      }
      var home = G.visualCentroid(v, 0);
      var away = G.visualCentroid(v, factor);
      guides.push([home, away]);
      all.push(iso(home));
      all.push(iso(away));
      if (v.partNo) {
        var pull = Math.hypot(away[0] - home[0], away[1] - home[1], away[2] - home[2]);
        marks.push({ no: String(v.partNo), at: away, home: home, pull: pull });
      }
    }
    var b = boundsOf(all, 120);
    var map = makeMap(b.minX, b.minY, b.maxX, b.maxY, 18, 20, 18, 24, 420, 297);
    function paper(p) {
      var q = iso(p);
      return map.p(q[0], q[1]);
    }
    for (var g = 0; g < guides.length; g++) {
      var A = paper(guides[g][0]);
      var B = paper(guides[g][1]);
      if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 1.2) continue;
      c.line(A[0], A[1], B[0], B[1], 0.2, "#8aa4b8", [1.1, 0.9]);
    }
    painted.sort(function (a, b2) { return a.depth - b2.depth; });
    for (var k = 0; k < painted.length; k++) {
      var facePts = painted[k].pts.map(paper);
      c.poly(facePts, 0.18, "#6b4a2e", painted[k].fill);
    }
    var byNo = {};
    for (var m = 0; m < marks.length; m++) {
      var prev = byNo[marks[m].no];
      if (!prev || marks[m].pull > prev.pull) byNo[marks[m].no] = marks[m];
    }
    var tags = Object.keys(byNo).map(function (key) { return byNo[key]; });
    tags.sort(function (a, b2) { return Number(a.no) - Number(b2.no); });
    var used = [];
    for (var t = 0; t < tags.length; t++) {
      var P = paper(tags[t].at);
      var H = paper(tags[t].home);
      var dx = P[0] - H[0];
      var dy = P[1] - H[1];
      var mag = Math.hypot(dx, dy) || 1;
      var dirx = mag > 1.5 ? dx / mag : (t % 2 ? 0.2 : -0.2);
      var diry = mag > 1.5 ? dy / mag : -1;
      var bx = Math.max(16, Math.min(404, P[0] + dirx * 11));
      var by = Math.max(18, Math.min(274, P[1] + diry * 11));
      for (var step = 0; step < 14; step++) {
        var hit = false;
        for (var u = 0; u < used.length; u++) {
          if (Math.hypot(used[u].x - bx, used[u].y - by) < 12.5) { hit = true; break; }
        }
        if (!hit) break;
        bx = Math.max(16, Math.min(404, bx + dirx * 6));
        by = Math.max(18, Math.min(274, by + diry * 6));
      }
      used.push({ no: tags[t].no, x: bx, y: by });
      (function (no, x1, y1, x2, y2) {
        c.group("balloon-" + no, "balloon", function (g) {
          g.line(x1, y1, x2, y2, 0.22, "#9a3412");
          g.circle(x2, y2, 5.4, 0.45, "#9a3412", "#fffdf8");
          g.text(x2, y2, no, 4.3, "center", "mid", "#9a3412");
        });
      })(tags[t].no, P[0], P[1], bx, by);
    }
    c.text(12, 297 - 11, "One number per part. The same number in the parts list is the same finished size.", 2.4, "left", "top", "#6b6258");
    return pg;
  }

  function partByRole(model, role) {
    for (var i = 0; i < model.parts.length; i++) {
      if (model.parts[i].roleOrder && model.parts[i].roleOrder.indexOf(role) >= 0) return model.parts[i];
    }
    return null;
  }

  function drawStringer(c, model, flight, box, title, role) {
    var part = partByRole(model, role);
    var tag = part ? part.no + "  " + title : title;
    c.text(box.x, box.y, tag + "    qty " + model.params.stringerCount, 3.1, "left", "top", "#241c16");
    c.text(box.x, box.y + 4.2, "Board " + FMT(model.params.stringerThick) + " × " + FMT(model.params.stringerWidth) +
      " mm. Slope " + FMT(flight.stockLen) + " mm. Pitch " + FMT(flight.pitchDeg) + "°.", 2.35, "left", "top", "#3f372f");
    var pts = flight.pts;
    var minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < pts.length; i++) {
      if (pts[i][1] < minY) minY = pts[i][1];
      if (pts[i][1] > maxY) maxY = pts[i][1];
    }
    var pad = 30;
    var map = makeMap(
      -pad, minY - pad, flight.runTop + pad * 2, maxY + pad,
      box.x + 16, box.y + 12, 420 - (box.x + box.w), 297 - (box.y + box.h) + 8,
      420, 297
    );
    polyMap(c, pts, map, 0.4, "#6b4a2e", "wood-dark");
    var step = Math.max(1, Math.round(flight.nTread / 2));
    var ySup = flight.y0 + step * flight.r - flight.t;
    var x0 = (step - 1) * flight.g;
    var x1 = step * flight.g;
    dimH(c, map.p(x0, ySup)[0], map.p(x1, ySup)[0], map.p(x0, ySup)[1] - 5, "going " + FMT(flight.g), "wallLength");
    dimV(c, map.p(x1, ySup)[1], map.p(x1, ySup + flight.r)[1], map.p(x1, ySup)[0] + 7, "riser " + FMT(flight.r), "totalRisers");
    dimH(c, map.p(0, minY)[0], map.p(flight.runTop, minY)[0], map.p(0, minY)[1] + 8, "run " + FMT(flight.runTop), "wallLength");
    dimV(c, map.p(0, minY)[1], map.p(0, maxY)[1], box.x + 6, FMT(Math.round(maxY - minY)), "totalRise");
    if (flight.foot) {
      dimH(c, map.p(flight.foot.run0, flight.foot.y)[0], map.p(flight.foot.run1, flight.foot.y)[0], map.p(0, flight.foot.y)[1] - 4, "level foot " + FMT(flight.foot.length), "stringerWidth");
    }
    var inner = map.p(flight.g, flight.y0 + flight.r - flight.t);
    c.text(inner[0] + 2, inner[1] + 6, "throat " + FMT(flight.throat), 2.3, "left", "top", "#9a3412");
    c.text(map.p(flight.runTop, maxY)[0] - 1, map.p(flight.runTop, maxY)[1] - 2, "plumb " + FMT(90 - flight.pitchDeg) + "°", 2.3, "right", "bottom", "#1d4e89");
    c.text(map.p(flight.runTop * 0.55, minY)[0], map.p(flight.runTop * 0.55, minY)[1] - 3, FMT(flight.pitchDeg) + "° pitch", 2.3, "center", "bottom", "#1d4e89");
    if (flight.tailDrop > 5) {
      c.text(map.p(12, flight.y0 - flight.tailDrop * 0.4)[0], map.p(12, flight.y0 - flight.tailDrop * 0.4)[1], "tail " + FMT(flight.tailDrop), 2.2, "left", "mid", "#9a3412");
    }
    c.text(box.x, box.y + box.h - 8, flight.nTread + " equal goings. First support is " + FMT(flight.r - flight.t) + " mm above the lower floor, then full risers of " + FMT(flight.r) + " mm.", 2.2, "left", "top", "#3f372f");
  }

  function fabricationPage(model) {
    var pg = page(420, 297, model, "Stringer fabrication");
    var c = pg.c;
    c.text(10, 11, "One board per stringer. Mark the going and the riser with a framing square. Set the steps out equal.", 2.5, "left", "top", "#3f372f");
    drawStringer(c, model, model.upper, { x: 12, y: 16, w: 228, h: 172 }, "Upper stringer", "Upper stringer");
    drawStringer(c, model, model.lower, { x: 252, y: 16, w: 156, h: 142 }, "Lower stringer", "Lower stringer");

    var sx = 262;
    var sy = 168;
    c.text(sx, sy, "Framing square", 3, "left", "top", "#241c16");
    c.text(sx, sy + 4.2, "Tongue = going " + FMT(model.going) + " mm. Blade = riser " + FMT(model.riser) + " mm.", 2.3, "left", "top", "#3f372f");
    var ox = sx + 8;
    var oy = sy + 52;
    c.line(ox, oy, ox + 62, oy, 0.7, "#6b4a2e");
    c.line(ox, oy, ox, oy - 42, 0.7, "#6b4a2e");
    c.line(ox + 62, oy, ox, oy - 42, 0.45, "#1d4e89");
    c.text(ox + 31, oy + 3.5, "going " + FMT(model.going), 2.4, "center", "top", "#1d4e89");
    c.text(ox - 3, oy - 21, "riser " + FMT(model.riser), 2.3, "right", "mid", "#1d4e89", 90);
    c.text(ox + 36, oy - 16, FMT(model.pitchDeg) + "°", 2.6, "left", "mid", "#1d4e89");
    c.text(ox + 4, oy - 6, "90°", 2.2, "left", "bottom", "#241c16");
    var trim = 14;
    c.line(ox, oy - trim, ox + 28, oy - trim, 0.25, "#9a3412", [1, 0.7]);
    c.text(ox + 30, oy - trim, "trim " + FMT(model.params.treadThickness) + " mm for the tread", 2.2, "left", "mid", "#9a3412");
    c.text(sx, sy + 78, "Plumb cut is " + FMT(90 - model.pitchDeg) + "° off the slope. Level cut is " + FMT(model.pitchDeg) + "° off the slope.", 2.25, "left", "top", "#3f372f");
    c.text(sx, sy + 83, "Throat " + FMT(model.upper.throat) + " mm on the upper stringer. Keep it above 90 mm.", 2.25, "left", "top", "#3f372f");
    c.text(sx, sy + 88, "Lower stringer: level foot on a shoe. Upper stringer: plumb cut hung on the landing rim.", 2.25, "left", "top", "#3f372f");
    return pg;
  }

  function paperRect(c, x, y, w, h, fill) {
    c.rect(x, y - h, w, h, 0.35, "#241c16", fill || "wood");
  }

  function treadsPage(model) {
    var pg = page(420, 297, model, "Treads");
    var c = pg.c;
    var p = model.params;
    c.text(10, 12, "Square edge, no bullnose. Grain along the length. Pilot the screws over each stringer.", 2.7, "left", "top", "#3f372f");
    var upperTread = partByRole(model, "Upper tread");
    var lowerTread = partByRole(model, "Lower tread");
    var sameTread = upperTread && lowerTread && upperTread.no === lowerTread.no;
    var treadTitle = sameTread
      ? upperTread.no + "  Tread    " + upperTread.useNote
      : (upperTread ? upperTread.no + "  " : "") + "Upper tread";
    drawFlat(c, 16, 250, model.treadDepth, p.width, 0.16, treadTitle, sameTread ? "qty " + upperTread.qty : "qty " + model.upperTreads, FMT(model.treadDepth), FMT(p.width), "thickness " + FMT(p.treadThickness) + " mm", p.nosing);
    if (!sameTread) {
      drawFlat(c, 16, 150, model.treadDepth, p.landingLength, 0.16, (lowerTread ? lowerTread.no + "  " : "") + "Lower tread", "qty " + model.lowerTreads, FMT(model.treadDepth), FMT(p.landingLength), "thickness " + FMT(p.treadThickness) + " mm", p.nosing);
    }
    var depthLine = p.showRisers && p.riserSeat === "top"
      ? "Depth is going " + FMT(model.going) + " plus nosing " + FMT(p.nosing) + " plus riser " + FMT(model.spec.riserThick) + " mm. The board ends at the inner face of the riser."
      : "Depth is going " + FMT(model.going) + " plus nosing " + FMT(p.nosing) + " mm. The shaded strip is the nosing. With risers under the step, the board ends at the front of the riser.";
    c.text(16, 70, depthLine, 2.6, "left", "top", "#3f372f");
    return pg;
  }

  function drawFlat(c, x, yTop, depth, length, scale, title, qty, depthLabel, lengthLabel, thick, nosing) {
    var w = length * scale;
    var h = depth * scale;
    c.text(x, yTop + 6, title + "    " + qty, 3.2, "left", "bottom", "#241c16");
    c.rect(x, yTop - h, w, h, 0.4, "#241c16", "wood");
    if (nosing > 0) {
      var nh = nosing * scale;
      c.rect(x, yTop - nh, w, nh, 0, null, "wood");
      c.line(x, yTop - nh, x + w, yTop - nh, 0.2, "#9a3412");
    }
    dimH(c, x, x + w, yTop - h - 6, lengthLabel);
    dimV(c, yTop - h, yTop, x + w + 8, depthLabel);
    c.text(x + 2, yTop - h / 2, thick, 2.6, "left", "mid", "#241c16");
  }

  function landingPage(model) {
    var pg = page(420, 297, model, "Landing and header");
    var c = pg.c;
    c.text(10, 11, "Frame sits under the deck. Deck boards run from the long wall toward the room and include the nosing.", 2.6, "left", "top", "#3f372f");
    var want = ["Ledger, long wall", "Ledger, window wall", "Front rim", "Side rim", "Landing joist", "Landing post", "Deck board", "Top header"];
    var items = [];
    for (var w = 0; w < want.length; w++) {
      for (var pi = 0; pi < model.parts.length; pi++) {
        var part = model.parts[pi];
        if (part.roleOrder.indexOf(want[w]) >= 0 && items.indexOf(part) < 0) items.push(part);
      }
    }
    var scale = 0.09;
    var colW = 200;
    items.forEach(function (part, index) {
      var col = index < 4 ? 0 : 1;
      var row = index < 4 ? index : index - 4;
      var x = 14 + col * colW;
      var y = 250 - row * 58;
      var w = Math.max(22, Math.min(150, part.length * scale));
      var h = Math.max(8, part.w * scale);
      c.text(x, y + 3, part.no + "  " + part.name + "   qty " + part.qty, 2.8, "left", "bottom", "#241c16");
      paperRect(c, x, y, w, h, part.name === "Top header" ? "wood-dark" : "wood");
      dimH(c, x, x + w, y - h - 4, FMT(part.length));
      dimV(c, y - h, y, x + w + 6, FMT(part.w));
      c.text(x, y - h - 9, "thk " + FMT(part.t) + " mm", 2.4, "left", "top", "#3f372f");
    });
    return pg;
  }

  function balustradePage(model) {
    if (!model.handrail) return null;
    var pg = page(420, 297, model, "Newels, balusters, handrail");
    var c = pg.c;
    c.text(10, 11, "Rail is " + FMT(model.params.handrailHeight) + " mm vertically above the nosing line. Clear gap about " + FMT(model.handrail.gap) + " mm.", 2.6, "left", "top", "#3f372f");
    model.newels.forEach(function (n, idx) {
      var x = 20 + idx * 70;
      var scale = 0.1;
      var h = n.h * scale;
      c.text(x, 250, n.id, 3, "left", "bottom", "#241c16");
      paperRect(c, x, 244, 12, h, "wood-dark");
      dimV(c, 244 - h, 244, x + 18, FMT(n.h));
      c.text(x, 244 - h - 6, "90 × 90", 2.5, "left", "top", "#3f372f");
    });
    c.text(170, 250, "H1 handrail", 3, "left", "bottom", "#241c16");
    c.text(170, 242, "Section " + model.handrail.width + " × " + model.handrail.height + " mm", 2.6, "left", "top", "#3f372f");
    c.text(170, 236, "Long point to long point " + FMT(model.handrail.length) + " mm", 2.6, "left", "top", "#3f372f");
    c.text(170, 230, "Cut both ends plumb at " + FMT(model.pitchDeg) + "° (saw angle off square).", 2.6, "left", "top", "#3f372f");
    var railW = 200;
    c.line(170, 210, 170 + railW, 210 - railW * Math.tan(model.pitchDeg * Math.PI / 180) * 0.35, 1.4, "#8a5a32");
    c.text(170, 168, "B1 balusters  " + model.handrail.count + " of " + FMT(model.params.balusterSize) + " × " + FMT(model.params.balusterSize) + " mm. Square cuts.", 3, "left", "bottom", "#241c16");
    c.text(170, 160, "Length is the clear length from the top of the tread to the underside of the rail.", 2.5, "left", "top", "#3f372f");
    var by = 152;
    c.text(170, by, "Length mm", 2.6, "left", "top", "#9a3412");
    c.text(230, by, "Qty", 2.6, "left", "top", "#9a3412");
    by -= 5;
    model.balusterSchedule.forEach(function (row) {
      c.text(170, by, String(row.length), 2.7, "left", "top", "#241c16");
      c.text(230, by, String(row.qty), 2.7, "left", "top", "#241c16");
      by -= 4.2;
    });
    return pg;
  }

  function productionPages(model) {
    return [
      fabricationPage(model),
      treadsPage(model),
      landingPage(model),
      balustradePage(model)
    ].filter(function (pg) { return pg; });
  }

  function woodDefs() {
    return '<defs>' +
      '<pattern id="wood" patternUnits="userSpaceOnUse" width="28" height="12">' +
      '<rect width="28" height="12" fill="#f3e6d0"/>' +
      '<path d="M0 1.1 C7 0.5 14 1.6 21 0.9 C24 0.6 26 1.2 28 1.0" fill="none" stroke="rgba(156,104,58,0.42)" stroke-width="0.16"/>' +
      '<path d="M0 3.2 C8 3.8 15 2.8 22 3.5 C25 3.8 27 3.1 28 3.3" fill="none" stroke="rgba(150,98,52,0.28)" stroke-width="0.12"/>' +
      '<path d="M0 5.6 C6 5.0 13 6.2 20 5.4 C24 5.0 26 5.8 28 5.5" fill="none" stroke="rgba(112,68,32,0.55)" stroke-width="0.22"/>' +
      '<path d="M0 8.0 C9 8.6 16 7.4 23 8.2 C26 8.5 27 7.8 28 8.1" fill="none" stroke="rgba(150,98,52,0.32)" stroke-width="0.13"/>' +
      '<path d="M0 10.4 C7 9.8 14 10.8 21 10.1 C24 9.8 26 10.5 28 10.3" fill="none" stroke="rgba(140,88,46,0.38)" stroke-width="0.15"/>' +
      '</pattern>' +
      '<pattern id="wood-dark" patternUnits="userSpaceOnUse" width="28" height="12">' +
      '<rect width="28" height="12" fill="#e4d0b0"/>' +
      '<path d="M0 1.1 C7 0.5 14 1.6 21 0.9 C24 0.6 26 1.2 28 1.0" fill="none" stroke="rgba(120,72,34,0.5)" stroke-width="0.17"/>' +
      '<path d="M0 3.2 C8 3.8 15 2.8 22 3.5 C25 3.8 27 3.1 28 3.3" fill="none" stroke="rgba(130,80,40,0.34)" stroke-width="0.12"/>' +
      '<path d="M0 5.6 C6 5.0 13 6.2 20 5.4 C24 5.0 26 5.8 28 5.5" fill="none" stroke="rgba(90,52,24,0.6)" stroke-width="0.24"/>' +
      '<path d="M0 8.0 C9 8.6 16 7.4 23 8.2 C26 8.5 27 7.8 28 8.1" fill="none" stroke="rgba(130,80,40,0.36)" stroke-width="0.13"/>' +
      '<path d="M0 10.4 C7 9.8 14 10.8 21 10.1 C24 9.8 26 10.5 28 10.3" fill="none" stroke="rgba(110,64,30,0.45)" stroke-width="0.16"/>' +
      '</pattern></defs>';
  }

  function paintFill(fill) {
    if (fill === "wood") return "url(#wood)";
    if (fill === "wood-dark") return "url(#wood-dark)";
    return fill || "none";
  }

  function svgCmds(parts, cmds, dx, dy) {
    dx = dx || 0;
    dy = dy || 0;
    for (var i = 0; i < cmds.length; i++) {
      var d = cmds[i];
      if (d.op === "group") {
        parts.push('<g data-drag="' + d.drag + '" data-id="' + esc(d.id) + '" transform="translate(' + (d.dx || 0) + ' ' + (d.dy || 0) + ')">');
        svgCmds(parts, d.cmds, 0, 0);
        parts.push("</g>");
      } else if (d.op === "rect") {
        var attrs = 'x="' + (d.x + dx) + '" y="' + (d.y + dy) + '" width="' + Math.max(0, d.w) + '" height="' + Math.max(0, d.h) + '"';
        attrs += ' fill="' + paintFill(d.fill) + '"';
        if (d.stroke && d.sw) attrs += ' stroke="' + d.stroke + '" stroke-width="' + d.sw + '"';
        else attrs += ' stroke="none"';
        parts.push("<rect " + attrs + "/>");
      } else if (d.op === "line") {
        var dash = d.dash ? ' stroke-dasharray="' + d.dash.join(" ") + '"' : "";
        parts.push('<line x1="' + (d.x1 + dx) + '" y1="' + (d.y1 + dy) + '" x2="' + (d.x2 + dx) + '" y2="' + (d.y2 + dy) + '" stroke="' + d.col + '" stroke-width="' + d.sw + '"' + dash + "/>");
      } else if (d.op === "poly") {
        var pts = d.pts.map(function (p) { return (p[0] + dx) + "," + (p[1] + dy); }).join(" ");
        parts.push('<polygon points="' + pts + '" fill="' + paintFill(d.fill) + '" stroke="' + (d.stroke || "none") + '" stroke-width="' + (d.sw || 0) + '" stroke-linejoin="round"/>');
      } else if (d.op === "circle") {
        parts.push('<circle cx="' + (d.x + dx) + '" cy="' + (d.y + dy) + '" r="' + d.r + '" fill="' + paintFill(d.fill) + '" stroke="' + (d.stroke || "none") + '" stroke-width="' + d.sw + '"/>');
      } else if (d.op === "text") {
        var anchor = d.align === "center" ? "middle" : d.align === "right" ? "end" : "start";
        var base = d.base === "top" ? "hanging" : d.base === "bottom" ? "auto" : "middle";
        var textDy = d.base === "bottom" ? -0.3 : 0;
        var x = d.x + dx;
        var y = d.y + dy + textDy;
        var rot = d.rot ? ' transform="rotate(' + (-d.rot) + " " + x + " " + (d.y + dy) + ')"' : "";
        parts.push('<text x="' + x + '" y="' + y + '"' + rot + ' font-family="Segoe UI, Helvetica, sans-serif" font-size="' + d.size + '" text-anchor="' + anchor + '" dominant-baseline="' + base + '" fill="' + d.col + '">' + esc(d.s) + "</text>");
      }
    }
  }

  function toSvg(pg) {
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + pg.w + " " + pg.h + '" width="100%" role="img">');
    parts.push(woodDefs());
    svgCmds(parts, pg.cmds, 0, 0);
    parts.push("</svg>");
    return parts.join("");
  }

  function drawThumb(c, part, x, y, w, h) {
    c.rect(x, y, w, h, 0.25, "#6b4a2e", "wood");
    if (part.profile && part.profile.length > 2) {
      var pts = part.profile;
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (var i = 0; i < pts.length; i++) {
        if (pts[i][0] < minX) minX = pts[i][0];
        if (pts[i][1] < minY) minY = pts[i][1];
        if (pts[i][0] > maxX) maxX = pts[i][0];
        if (pts[i][1] > maxY) maxY = pts[i][1];
      }
      var s = Math.min((w - 3) / Math.max(1, maxX - minX), (h - 3) / Math.max(1, maxY - minY));
      var ox = x + (w - (maxX - minX) * s) / 2;
      var oy = y + h - (h - (maxY - minY) * s) / 2;
      var mapped = pts.map(function (p) {
        return [ox + (p[0] - minX) * s, oy - (p[1] - minY) * s];
      });
      c.poly(mapped, 0.3, "#6b4a2e", "wood");
      return;
    }
    if (part.thumb === "post") {
      var pw = Math.min(w * 0.28, 8);
      c.rect(x + (w - pw) / 2, y + 1.5, pw, h - 3, 0.25, "#6b4a2e", "wood");
      return;
    }
    var lines = part.thumb === "rail" ? 2 : 3;
    for (var n = 1; n <= lines; n++) {
      var gy = y + (h * n) / (lines + 1);
      c.line(x + 1.2, gy, x + w - 1.2, gy, 0.15, "#c4a574");
    }
  }

  function thumbSvg(part) {
    var c = C();
    drawThumb(c, part, 0.4, 0.4, 71, 31);
    return toSvg({ w: 72, h: 32, cmds: c.cmds });
  }

  function explodedPages(model) {
    return [explodedPage(model)];
  }

  function build(model) {
    HL = model && model.hl ? model.hl : "";
    return {
      construction: [planPage(model), elevationPage(model), sectionPage(model)],
      exploded: explodedPages(model),
      production: productionPages(model)
    };
  }

  global.StairDrawings = { build: build, toSvg: toSvg, thumbSvg: thumbSvg, setView: setView, explodedPages: explodedPages };
})(typeof self !== "undefined" ? self : this);
