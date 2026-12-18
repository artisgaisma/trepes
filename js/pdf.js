/* Vector PDF export from the same sheet commands as the on-screen drawings. */
(function (global) {
  function rgb(hex) {
    var h = hex.replace("#", "");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function poly(doc, pts, style) {
    if (!pts || pts.length < 2) return;
    var rel = [];
    for (var i = 1; i < pts.length; i++) {
      rel.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]);
    }
    doc.lines(rel, pts[0][0], pts[0][1], [1, 1], style, true);
  }

  function isWood(fill) {
    return fill === "wood" || fill === "wood-dark";
  }

  function woodRgb(fill) {
    return fill === "wood-dark" ? [228, 208, 176] : [243, 230, 208];
  }

  function strokeGrain(doc, box) {
    var step = 2.6;
    var y0 = Math.floor(box.minY / step) * step - step;
    var y1 = box.maxY + step;
    for (var y = y0; y <= y1; y += step) {
      var n = Math.round(y / step);
      var dark = n % 5 === 0;
      doc.setDrawColor(dark ? 112 : 158, dark ? 68 : 104, dark ? 32 : 58);
      doc.setLineWidth(dark ? 0.22 : 0.11);
      var segs = [];
      var xPrev = box.minX - 1;
      var yPrev = y + Math.sin(xPrev * 0.45 + n) * 0.35;
      for (var x = box.minX + 3; x <= box.maxX + 2; x += 4) {
        var yy = y + Math.sin(x * 0.45 + n) * 0.35;
        segs.push([x - xPrev, yy - yPrev]);
        xPrev = x;
        yPrev = yy;
      }
      if (segs.length) doc.lines(segs, box.minX - 1, y + Math.sin((box.minX - 1) * 0.45 + n) * 0.35, [1, 1], "S", false);
    }
  }

  function drawCmds(doc, cmds, dx, dy) {
    doc.setFont("helvetica", "normal");
    for (var i = 0; i < cmds.length; i++) {
      var d = cmds[i];
      if (d.op === "group") {
        drawCmds(doc, d.cmds, dx + (d.dx || 0), dy + (d.dy || 0));
        continue;
      }
      if (d.op === "rect") {
        var style = "S";
        if (d.fill && !isWood(d.fill)) {
          var f = rgb(d.fill);
          doc.setFillColor(f[0], f[1], f[2]);
          style = "F";
        }
        if (d.stroke && d.sw) {
          var s = rgb(d.stroke);
          doc.setDrawColor(s[0], s[1], s[2]);
          doc.setLineWidth(d.sw);
          style = d.fill ? "FD" : "S";
        }
        var rx = d.x + dx;
        var ry = d.y + dy;
        var rw = Math.max(0, d.w);
        var rh = Math.max(0, d.h);
        if (isWood(d.fill)) {
          var wb = woodRgb(d.fill);
          doc.setFillColor(wb[0], wb[1], wb[2]);
          doc.rect(rx, ry, rw, rh, "F");
          doc.saveGraphicsState();
          doc.rect(rx, ry, rw, rh, null).clip().discardPath();
          strokeGrain(doc, { minX: rx, minY: ry, maxX: rx + rw, maxY: ry + rh });
          doc.restoreGraphicsState();
          if (d.stroke && d.sw) {
            var ws = rgb(d.stroke);
            doc.setDrawColor(ws[0], ws[1], ws[2]);
            doc.setLineWidth(d.sw);
            doc.rect(rx, ry, rw, rh, "S");
          }
        } else {
          doc.rect(rx, ry, rw, rh, style);
        }
      } else if (d.op === "line") {
        var col = rgb(d.col || "#241c16");
        doc.setDrawColor(col[0], col[1], col[2]);
        doc.setLineWidth(d.sw || 0.25);
        if (d.dash && d.dash.length) doc.setLineDashPattern(d.dash, 0);
        else doc.setLineDashPattern([], 0);
        doc.line(d.x1 + dx, d.y1 + dy, d.x2 + dx, d.y2 + dy);
        doc.setLineDashPattern([], 0);
      } else if (d.op === "poly") {
        var styleP = "S";
        if (d.fill && !isWood(d.fill)) {
          var fp = rgb(d.fill);
          doc.setFillColor(fp[0], fp[1], fp[2]);
          styleP = "F";
        }
        if (d.stroke) {
          var sp = rgb(d.stroke);
          doc.setDrawColor(sp[0], sp[1], sp[2]);
          doc.setLineWidth(d.sw || 0.3);
          styleP = d.fill ? "FD" : "S";
        }
        var shifted = d.pts.map(function (p) { return [p[0] + dx, p[1] + dy]; });
        if (isWood(d.fill)) {
          var wp = woodRgb(d.fill);
          doc.setFillColor(wp[0], wp[1], wp[2]);
          poly(doc, shifted, "F");
          var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (var pi = 0; pi < shifted.length; pi++) {
            if (shifted[pi][0] < minX) minX = shifted[pi][0];
            if (shifted[pi][1] < minY) minY = shifted[pi][1];
            if (shifted[pi][0] > maxX) maxX = shifted[pi][0];
            if (shifted[pi][1] > maxY) maxY = shifted[pi][1];
          }
          doc.saveGraphicsState();
          var rel = [];
          for (var ri = 1; ri < shifted.length; ri++) {
            rel.push([shifted[ri][0] - shifted[ri - 1][0], shifted[ri][1] - shifted[ri - 1][1]]);
          }
          doc.lines(rel, shifted[0][0], shifted[0][1], [1, 1], null, true).clip().discardPath();
          strokeGrain(doc, { minX: minX, minY: minY, maxX: maxX, maxY: maxY });
          doc.restoreGraphicsState();
          if (d.stroke) {
            var spw = rgb(d.stroke);
            doc.setDrawColor(spw[0], spw[1], spw[2]);
            doc.setLineWidth(d.sw || 0.3);
            poly(doc, shifted, "S");
          }
        } else {
          poly(doc, shifted, styleP);
        }
      } else if (d.op === "circle") {
        var styleC = "S";
        if (d.fill) {
          var fc = rgb(d.fill);
          doc.setFillColor(fc[0], fc[1], fc[2]);
          styleC = "F";
        }
        if (d.stroke) {
          var sc = rgb(d.stroke);
          doc.setDrawColor(sc[0], sc[1], sc[2]);
          doc.setLineWidth(d.sw || 0.25);
          styleC = d.fill ? "FD" : "S";
        }
        doc.circle(d.x + dx, d.y + dy, d.r, styleC);
      } else if (d.op === "text") {
        var tx = d.x + dx;
        var ty = d.y + dy;
        if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
        var tc = rgb(d.col || "#241c16");
        doc.setTextColor(tc[0], tc[1], tc[2]);
        doc.setFontSize((d.size || 3) * 2.8346);
        var align = d.align === "center" ? "center" : d.align === "right" ? "right" : "left";
        var baseline = d.base === "top" ? "top" : d.base === "bottom" ? "bottom" : "middle";
        var opts = { align: align, baseline: baseline };
        if (d.rot) opts.angle = d.rot;
        doc.text(String(d.s), tx, ty, opts);
      }
    }
  }

  function drawPage(doc, pg) {
    drawCmds(doc, pg.cmds, 0, 0);
  }

  function sheets(pages, filename) {
    var jsPDF = global.jspdf.jsPDF;
    var doc = new jsPDF({ unit: "mm", format: "a3", orientation: "landscape" });
    for (var i = 0; i < pages.length; i++) {
      if (i) doc.addPage("a3", "landscape");
      drawPage(doc, pages[i]);
    }
    doc.save(filename);
  }

  function wrap(doc, text, width) {
    return doc.splitTextToSize(String(text || ""), width);
  }

  function drawThumb(doc, part, x, y, w, h) {
    doc.setFillColor(246, 234, 214);
    doc.setDrawColor(107, 74, 46);
    doc.setLineWidth(0.2);
    doc.rect(x, y, w, h, "FD");
    if (part.profile && part.profile.length > 2) {
      var pts = part.profile;
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (var i = 0; i < pts.length; i++) {
        if (pts[i][0] < minX) minX = pts[i][0];
        if (pts[i][1] < minY) minY = pts[i][1];
        if (pts[i][0] > maxX) maxX = pts[i][0];
        if (pts[i][1] > maxY) maxY = pts[i][1];
      }
      var s = Math.min((w - 1.6) / Math.max(1, maxX - minX), (h - 1.6) / Math.max(1, maxY - minY));
      var ox = x + (w - (maxX - minX) * s) / 2;
      var oy = y + h - (h - (maxY - minY) * s) / 2;
      var mapped = pts.map(function (p) {
        return [ox + (p[0] - minX) * s, oy - (p[1] - minY) * s];
      });
      doc.setFillColor(231, 200, 154);
      poly(doc, mapped, "FD");
      return;
    }
    doc.setDrawColor(196, 165, 116);
    doc.setLineWidth(0.12);
    var lines = part.thumb === "post" ? 0 : 3;
    for (var n = 1; n <= lines; n++) {
      var gy = y + (h * n) / (lines + 1);
      doc.line(x + 0.8, gy, x + w - 0.8, gy);
    }
    if (part.thumb === "post") {
      var pw = Math.min(w * 0.28, 4);
      doc.setFillColor(231, 200, 154);
      doc.rect(x + (w - pw) / 2, y + 0.8, pw, h - 1.6, "FD");
    }
  }

  function partsPdf(model, doc) {
    var jsPDF = global.jspdf.jsPDF;
    var own = !doc;
    if (own) doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    else doc.addPage("a4", "portrait");
    var y = 16;
    var left = 12;
    var pageH = 297;
    function need(h) {
      if (y + h > pageH - 14) {
        doc.addPage("a4", "portrait");
        y = 16;
      }
    }
    function heading(text) {
      need(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(36, 28, 22);
      doc.text(text, left, y);
      y += 7;
      doc.setFont("helvetica", "normal");
    }
    heading("Loft stair — parts list");
    doc.setFontSize(9);
    doc.setTextColor(90, 80, 70);
    var p = model.params;
    var sub = "Rise " + model.riser.toFixed(1) + " mm × " + p.totalRisers +
      "   Going " + model.going.toFixed(1) + " mm   Landing " + model.landingHeight.toFixed(0) +
      " mm   Wall " + p.wallLength + "   Width " + p.width;
    doc.text(sub, left, y);
    y += 6;
    doc.setTextColor(36, 28, 22);

    var cols = [12, 22, 46, 92, 148, 160, 174, 190];
    var heads = ["No", "Part", "Name", "Note", "Qty", "Thk", "W", "L"];
    function tableHead() {
      need(8);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      for (var i = 0; i < heads.length; i++) doc.text(heads[i], cols[i], y);
      y += 1.5;
      doc.setDrawColor(36, 28, 22);
      doc.setLineWidth(0.2);
      doc.line(left, y, 198, y);
      y += 4;
      doc.setFont("helvetica", "normal");
    }
    tableHead();
    model.parts.forEach(function (part) {
      var length = part.lengthMax ? part.length + "–" + part.lengthMax : String(part.length);
      var noteLines = wrap(doc, part.note || "", 52);
      if (!noteLines.length) noteLines = [""];
      var nameLines = wrap(doc, part.name, 42);
      var rowH = Math.max(14, Math.max(noteLines.length, nameLines.length) * 3.3 + 2);
      need(rowH + 1);
      doc.setFontSize(8);
      doc.setTextColor(36, 28, 22);
      doc.text(String(part.no || part.id), cols[0], y + 4);
      drawThumb(doc, part, cols[1], y - 1, 20, 12);
      for (var ni = 0; ni < nameLines.length; ni++) doc.text(nameLines[ni], cols[2], y + ni * 3.3);
      doc.setFontSize(7);
      doc.setTextColor(90, 70, 55);
      for (var n = 0; n < noteLines.length; n++) doc.text(noteLines[n], cols[3], y + n * 3.2);
      doc.setFontSize(8);
      doc.setTextColor(36, 28, 22);
      doc.text(String(part.qty), cols[4], y);
      doc.text(String(part.t), cols[5], y);
      doc.text(String(part.w), cols[6], y);
      doc.text(length, cols[7], y);
      y += rowH;
    });

    y += 4;
    heading("Timber to buy");
    doc.setFontSize(8);
    doc.setTextColor(90, 80, 70);
    doc.text("Lengths are standard stock that fit the cuts, plus a saw kerf. Offcut is what is left on those boards.", left, y);
    y += 5;
    doc.setTextColor(36, 28, 22);
    model.stock.forEach(function (group) {
      var boardTxt = group.boards.map(function (b) { return b.length; }).join(" + ");
      var names = group.names.join("; ");
      var lines = wrap(doc, group.section + " mm   " + group.material + "   boards " + boardTxt + "   offcut " + Math.round(group.offcut) + " mm. " + names, 180);
      need(lines.length * 3.6 + 2);
      doc.setFontSize(8);
      for (var i = 0; i < lines.length; i++) {
        doc.text(lines[i], left, y);
        y += 3.6;
      }
      y += 1.2;
    });

    y += 3;
    heading("Fixings");
    model.fasteners.forEach(function (item) {
      var lines = wrap(doc, item.qty + " × " + item.name + " — " + item.spec + ". " + item.note, 180);
      need(lines.length * 3.6 + 1);
      doc.setFontSize(8);
      for (var i = 0; i < lines.length; i++) {
        doc.text(lines[i], left, y);
        y += 3.6;
      }
    });

    if (model.balusterSchedule && model.balusterSchedule.length) {
      y += 3;
      heading("Baluster lengths");
      doc.setFontSize(8);
      model.balusterSchedule.forEach(function (row) {
        need(5);
        doc.text(row.length + " mm    qty " + row.qty, left, y);
        y += 4;
      });
    }

    y += 4;
    need(16);
    doc.setFontSize(8);
    doc.setTextColor(90, 70, 55);
    var foot = wrap(doc, "Sizes are finished millimetres. This is a carpentry layout: check stringer fixings, the post base, and the loft joists on site before you cut the header.", 180);
    for (var f = 0; f < foot.length; f++) {
      doc.text(foot[f], left, y);
      y += 3.6;
    }
    if (own) doc.save("loft-stair-parts.pdf");
    return doc;
  }

  function viewPage(doc, dataUrl) {
    doc.addPage("a3", "landscape");
    doc.setFillColor(243, 238, 230);
    doc.rect(0, 0, 420, 297, "F");
    doc.setDrawColor(36, 28, 22);
    doc.setLineWidth(0.45);
    doc.rect(5, 5, 410, 287, "S");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(36, 28, 22);
    doc.text("LOFT STAIR    3D view", 8, 12);
    doc.setFontSize(8);
    doc.setTextColor(90, 80, 70);
    doc.text("Assembled view at the dimensions on the other sheets. Orbit the model on screen for other angles.", 8, 18);
    if (dataUrl) {
      var props = doc.getImageProperties(dataUrl);
      var iw = props && props.width > 0 ? props.width : 1400;
      var ih = props && props.height > 0 ? props.height : 900;
      var maxW = 386;
      var maxH = 246;
      var scale = Math.min(maxW / iw, maxH / ih);
      var w = iw * scale;
      var h = ih * scale;
      var kind = dataUrl.indexOf("image/png") >= 0 ? "PNG" : "JPEG";
      doc.addImage(dataUrl, kind, (420 - w) / 2, 26 + (maxH - h) / 2, w, h);
    }
  }

  function all(pack, dataUrl) {
    var jsPDF = global.jspdf.jsPDF;
    var doc = new jsPDF({ unit: "mm", format: "a3", orientation: "landscape" });
    var drawings = pack.pages.construction.concat(pack.pages.exploded);
    for (var i = 0; i < drawings.length; i++) {
      if (i) doc.addPage("a3", "landscape");
      drawPage(doc, drawings[i]);
    }
    viewPage(doc, dataUrl);
    partsPdf(pack.model, doc);
    var prod = pack.pages.production;
    for (var p = 0; p < prod.length; p++) {
      doc.addPage("a3", "landscape");
      drawPage(doc, prod[p]);
    }
    doc.save("loft-stair.pdf");
  }

  global.StairPdf = {
    sheets: sheets,
    parts: partsPdf,
    all: all
  };
})(typeof self !== "undefined" ? self : this);
