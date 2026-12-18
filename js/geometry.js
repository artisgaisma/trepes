/* Stair geometry, parts, stock and fasteners.
   Units are millimetres. Room inputs are converted before they get here. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.StairGeometry = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var SPEC = {
    newel: 90,
    railW: 45,
    railH: 70,
    joistT: 50,
    joistH: 150,
    deckBoardW: 190,
    post: 90,
    headerThick: 50,
    headerLap: 80,
    riserThick: 20,
    rimLap: 80,
    stockLengths: [2400, 3000, 3600, 4200, 4800, 6000],
    waste: 1.1
  };

  var COLORS = {
    tread: "#c4a574",
    stringer: "#a67c52",
    frame: "#8d6b4a",
    post: "#6f5138",
    deck: "#d4b483",
    baluster: "#ead7b8",
    rail: "#b08968",
    newel: "#5c4632",
    header: "#4e3d30",
    riser: "#ddc7a2"
  };

  function defaultParams() {
    return {
      totalRise: 2800,
      wallLength: 3150,
      width: 950,
      landingLength: 950,
      landingWidth: 950,
      landingHeight: 600,
      landingLock: false,
      totalRisers: 14,
      risersToLanding: 3,
      treadThickness: 40,
      nosing: 30,
      stringerThick: 50,
      stringerWidth: 300,
      stringerCount: 3,
      balustrade: true,
      balusterSize: 40,
      maxGap: 100,
      handrailHeight: 900,
      floorThickness: 200,
      showRisers: false,
      riserSeat: "bottom",
      showRoom: true,
      showFloor: true,
      showLongWall: true,
      showWindowWall: true,
      showLoft: true,
      showStringers: true
    };
  }

  function num(v, fallback) {
    var n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function fmt(v) {
    if (!Number.isFinite(v)) return "–";
    var r = Math.round(v * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 0.05) return String(Math.round(r));
    return r.toFixed(1);
  }

  function hypot(a, b) {
    return Math.sqrt(a * a + b * b);
  }

  function roundMm(v) {
    return Math.round(v);
  }

  function sanitize(raw) {
    var d = defaultParams();
    var p = {
      totalRise: clamp(num(raw.totalRise, d.totalRise), 1800, 4500),
      wallLength: clamp(num(raw.wallLength, d.wallLength), 1500, 8000),
      width: clamp(num(raw.width, d.width), 600, 1600),
      landingLength: clamp(num(raw.landingLength, d.landingLength), 500, 2500),
      landingWidth: clamp(num(raw.landingWidth, d.landingWidth), 500, 2500),
      landingHeight: clamp(num(raw.landingHeight, d.landingHeight), 200, 2400),
      landingLock: raw.landingLock === true,
      totalRisers: Math.round(clamp(num(raw.totalRisers, d.totalRisers), 6, 22)),
      risersToLanding: Math.round(clamp(num(raw.risersToLanding, d.risersToLanding), 2, 10)),
      treadThickness: clamp(num(raw.treadThickness, d.treadThickness), 20, 70),
      nosing: clamp(num(raw.nosing, d.nosing), 0, 60),
      stringerThick: clamp(num(raw.stringerThick, d.stringerThick), 30, 90),
      stringerWidth: clamp(num(raw.stringerWidth, d.stringerWidth), 150, 450),
      stringerCount: num(raw.stringerCount, 3) >= 3 ? 3 : 2,
      balustrade: raw.balustrade !== false,
      balusterSize: clamp(num(raw.balusterSize, d.balusterSize), 20, 70),
      maxGap: clamp(num(raw.maxGap, d.maxGap), 60, 180),
      handrailHeight: clamp(num(raw.handrailHeight, d.handrailHeight), 750, 1200),
      floorThickness: clamp(num(raw.floorThickness, d.floorThickness), 80, 450),
      showRisers: raw.showRisers === true,
      riserSeat: raw.riserSeat === "top" ? "top" : "bottom",
      showRoom: raw.showRoom !== false,
      showFloor: raw.showFloor !== false,
      showLongWall: raw.showLongWall !== false,
      showWindowWall: raw.showWindowWall !== false,
      showLoft: raw.showLoft !== false,
      showStringers: raw.showStringers !== false
    };
    return p;
  }

  function distPointSeg(p, a, b) {
    var vx = b[0] - a[0];
    var vy = b[1] - a[1];
    var len2 = vx * vx + vy * vy;
    var t = len2 ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / len2 : 0;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    var dx = p[0] - (a[0] + t * vx);
    var dy = p[1] - (a[1] + t * vy);
    return hypot(dx, dy);
  }

  function clipAbove(pts, yMin) {
    var inside = function (p) { return p[1] >= yMin - 1e-6; };
    var intersect = function (a, b) {
      var dy = b[1] - a[1];
      var t = Math.abs(dy) < 1e-9 ? 0 : (yMin - a[1]) / dy;
      return [a[0] + (b[0] - a[0]) * t, yMin];
    };
    var output = [];
    for (var i = 0; i < pts.length; i++) {
      var cur = pts[i];
      var prev = pts[(i + pts.length - 1) % pts.length];
      var curIn = inside(cur);
      var prevIn = inside(prev);
      if (curIn) {
        if (!prevIn) output.push(intersect(prev, cur));
        output.push(cur);
      } else if (prevIn) {
        output.push(intersect(prev, cur));
      }
    }
    return dedupe(output);
  }

  function dedupe(pts) {
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var q = out[out.length - 1];
      if (!q || Math.abs(q[0] - p[0]) > 0.05 || Math.abs(q[1] - p[1]) > 0.05) out.push(p);
    }
    if (out.length > 2) {
      var a = out[0];
      var b = out[out.length - 1];
      if (Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) < 0.05) out.pop();
    }
    return out;
  }

  function slopeExtent(pts, ux, uy) {
    var min = Infinity;
    var max = -Infinity;
    for (var i = 0; i < pts.length; i++) {
      var s = pts[i][0] * ux + pts[i][1] * uy;
      if (s < min) min = s;
      if (s > max) max = s;
    }
    return max - min;
  }

  /* Cut stringer in a local frame: run increases uphill, y increases up.
     The lower walking surface is y0. nTread goings, nTread+1 risers. */
  function buildFlight(o) {
    var y0 = o.y0;
    var g = o.g;
    var r = o.r;
    var t = o.t;
    var nTread = o.nTread;
    var boardWidth = o.boardWidth;
    var floorY = o.floorY;
    var nRiser = nTread + 1;
    var runTop = nTread * g;
    var y1 = y0 + nRiser * r;
    var hyp = hypot(g, r);
    var notchPerp = (r * g) / hyp;
    var throatNom = boardWidth - notchPerp;
    var pitch = Math.atan2(r, g);
    var ux = g / hyp;
    var uy = r / hyp;
    var px = uy;
    var py = -ux;

    var icRun = g;
    var icY = y0 + r - t;
    var bx = icRun + throatNom * px;
    var by = icY + throatNom * py;

    function yBottom(run) {
      var s = (run - bx) / ux;
      return by + uy * s;
    }

    var yBot0 = yBottom(0);
    var yBotTop = yBottom(runTop);
    var saw = [];
    var inners = [];
    for (var i = 1; i <= nTread; i++) {
      var ySup = y0 + i * r - t;
      saw.push([(i - 1) * g, ySup]);
      saw.push([i * g, ySup]);
      inners.push([i * g, ySup]);
    }
    var yLastSup = y0 + nTread * r - t;

    var pts = [[0, yBot0]];
    for (var k = 0; k < saw.length; k++) pts.push(saw[k]);
    pts.push([runTop, yBotTop]);

    var clipped = false;
    if (yBot0 < floorY - 0.5 || yBotTop < floorY - 0.5) {
      pts = clipAbove(pts, floorY);
      clipped = true;
    }

    var bottomEdges = [];
    if (pts.length >= 2) {
      bottomEdges.push([pts[pts.length - 1], pts[0]]);
      if (clipped) {
        for (var e = 0; e < pts.length; e++) {
          var a = pts[e];
          var b = pts[(e + 1) % pts.length];
          if (Math.abs(a[1] - floorY) < 0.2 && Math.abs(b[1] - floorY) < 0.2 && Math.abs(a[0] - b[0]) > 1) {
            bottomEdges.push([a, b]);
          }
        }
      }
    }

    var throat = Infinity;
    for (var ii = 0; ii < inners.length; ii++) {
      for (var ee = 0; ee < bottomEdges.length; ee++) {
        var d = distPointSeg(inners[ii], bottomEdges[ee][0], bottomEdges[ee][1]);
        if (d < throat) throat = d;
      }
    }
    if (!Number.isFinite(throat)) throat = throatNom;

    var foot = null;
    for (var f = 0; f < bottomEdges.length; f++) {
      var fa = bottomEdges[f][0];
      var fb = bottomEdges[f][1];
      if (Math.abs(fa[1] - fb[1]) < 0.2 && Math.abs(fa[1] - y0) < 1.5) {
        foot = { y: fa[1], length: Math.abs(fb[0] - fa[0]), run0: Math.min(fa[0], fb[0]), run1: Math.max(fa[0], fb[0]) };
      } else if (clipped && Math.abs(fa[1] - floorY) < 0.2 && Math.abs(fb[1] - floorY) < 0.2) {
        foot = { y: floorY, length: Math.abs(fb[0] - fa[0]), run0: Math.min(fa[0], fb[0]), run1: Math.max(fa[0], fb[0]) };
      }
    }

    var stockLen = slopeExtent(pts, ux, uy);

    return {
      pts: pts,
      inners: inners,
      throat: throat,
      throatNom: throatNom,
      notchPerp: notchPerp,
      pitch: pitch,
      pitchDeg: pitch * 180 / Math.PI,
      hyp: hyp,
      ux: ux,
      uy: uy,
      runTop: runTop,
      y0: y0,
      y1: y1,
      yLastSup: yLastSup,
      yBot0: yBot0,
      yBotTop: yBotTop,
      g: g,
      r: r,
      t: t,
      nTread: nTread,
      nRiser: nRiser,
      boardWidth: boardWidth,
      foot: foot,
      stockLen: stockLen,
      clippedToFloor: clipped,
      tailDrop: yBot0 < y0 - 1 ? y0 - yBot0 : 0
    };
  }

  function packWithCap(pieces, cap) {
    var bins = [];
    for (var i = 0; i < pieces.length; i++) {
      var len = pieces[i];
      var placed = false;
      for (var b = 0; b < bins.length; b++) {
        var kerf = bins[b].cuts.length ? 4 : 0;
        if (bins[b].used + len + kerf <= cap + 0.1) {
          bins[b].used += len + kerf;
          bins[b].cuts.push(len);
          placed = true;
          break;
        }
      }
      if (!placed) bins.push({ used: len, cuts: [len] });
    }
    return bins;
  }

  function shrinkBins(bins) {
    return bins.map(function (b) {
      var need = b.used;
      var cap = null;
      for (var c = 0; c < SPEC.stockLengths.length; c++) {
        if (SPEC.stockLengths[c] >= need - 0.1) { cap = SPEC.stockLengths[c]; break; }
      }
      if (cap == null) cap = Math.ceil(need / 100) * 100;
      return { length: cap, cuts: b.cuts, remaining: cap - need };
    });
  }

  /* Pack cut lengths into stock boards. Tries each stock length as the
     bin size, then shrinks a bin to the shortest board that holds it. */
  function packBoards(lengths) {
    var pieces = lengths.map(function (len) { return Math.ceil(len); })
      .sort(function (a, b) { return b - a; });
    if (!pieces.length) return [];
    var maxP = pieces[0];
    var caps = [];
    for (var c = 0; c < SPEC.stockLengths.length; c++) {
      if (SPEC.stockLengths[c] >= maxP) caps.push(SPEC.stockLengths[c]);
    }
    if (!caps.length) caps.push(Math.ceil(maxP / 100) * 100);
    var best = null;
    for (var i = 0; i < caps.length; i++) {
      var bins = shrinkBins(packWithCap(pieces, caps[i]));
      var purchased = 0;
      for (var b = 0; b < bins.length; b++) purchased += bins[b].length;
      if (!best || purchased < best.purchased) best = { bins: bins, purchased: purchased };
    }
    return best.bins;
  }

  function computeStair(raw) {
    var p = sanitize(raw || {});
    var warnings = [];

    if (p.risersToLanding >= p.totalRisers - 1) {
      return { error: "Leave at least two risers above the landing. Lower the risers-to-landing count, or raise the total." };
    }

    var upperRisers = p.totalRisers - p.risersToLanding;
    var upperTreads = upperRisers - 1;
    var lowerRisers = p.risersToLanding;
    var lowerTreads = lowerRisers - 1;
    var upperRun = p.wallLength - p.landingLength;

    if (upperRun < 400) {
      return { error: "The landing is longer than the wall allows. Shorten the landing or lengthen the wall." };
    }
    if (upperTreads < 1) {
      return { error: "The upper flight needs at least one tread." };
    }

    var going = upperRun / upperTreads;
    var riserEqual = p.totalRise / p.totalRisers;
    var landingHeight;
    var riser;
    var landingStep;
    if (!p.landingLock) {
      riser = riserEqual;
      landingHeight = lowerRisers * riser;
      landingStep = riser;
    } else {
      landingHeight = p.landingHeight;
      if (landingHeight < 250 || landingHeight > p.totalRise - 400) {
        return { error: "Landing height has to sit between the floor and the loft, with room left for both flights." };
      }
      riser = (p.totalRise - landingHeight) / upperRisers;
      landingStep = landingHeight - lowerTreads * riser;
      if (riser < 80 || landingStep < 80) {
        return { error: "That landing height makes a riser shorter than 80 mm. Change the height or the number of risers." };
      }
      if (riser > 260 || landingStep > 280) {
        return { error: "That landing height makes a riser taller than 260 mm. Change the height or the number of risers." };
      }
    }
    var pitch = Math.atan2(riser, going);
    var pitchDeg = pitch * 180 / Math.PI;
    var blondel = 2 * riser + going;
    var hyp = hypot(going, riser);
    var notchPerp = (riser * going) / hyp;

    if (going < 80) {
      return { error: "The going is under 80 mm. Lengthen the wall, shrink the landing, or use fewer risers." };
    }
    if (p.stringerWidth <= notchPerp + 50) {
      return {
        error: "Stringer board is too narrow for this rise and going. The notch needs about " +
          fmt(notchPerp) + " mm, so the board should be at least " + fmt(notchPerp + 90) + " mm wide."
      };
    }

    var upper = buildFlight({
      y0: landingHeight,
      g: going,
      r: riser,
      t: p.treadThickness,
      nTread: upperTreads,
      boardWidth: p.stringerWidth,
      floorY: 0
    });
    var lower = buildFlight({
      y0: 0,
      g: going,
      r: riser,
      t: p.treadThickness,
      nTread: lowerTreads,
      boardWidth: p.stringerWidth,
      floorY: 0
    });

    upper.name = "Upper flight";
    lower.name = "Lower flight";
    upper.thick = p.stringerThick;
    lower.thick = p.stringerThick;

    var openGap = p.showRisers ? 0 : riser - p.treadThickness;
    var riserOnTread = p.showRisers && p.riserSeat === "top";
    var treadExtra = riserOnTread ? SPEC.riserThick : 0;
    var treadDepth = going + p.nosing + treadExtra;

    if (going < 250) {
      var need = p.landingLength + upperTreads * 250;
      warnings.push({
        level: "warn",
        text: "Going is " + fmt(going) + " mm. A comfortable tread going is at least 250 mm, which needs an along-wall length of about " + fmt(need) + " mm with this landing."
      });
    }
    if (pitchDeg > 40) {
      warnings.push({
        level: "warn",
        text: "Pitch is " + fmt(pitchDeg) + "°. A comfortable stair is usually 40° or under. This is a steep loft stair."
      });
    }
    if (riser > 200) {
      warnings.push({ level: "bad", text: "Riser is " + fmt(riser) + " mm. Keep it at 200 mm or under." });
    } else if (riser < 150) {
      warnings.push({ level: "warn", text: "Riser is " + fmt(riser) + " mm, which is low for a loft stair." });
    }
    if (blondel < 600 || blondel > 650) {
      warnings.push({
        level: "warn",
        text: "2 × riser + going is " + fmt(blondel) + " mm. The usual comfort band is 600–650 mm."
      });
    } else {
      warnings.push({
        level: "ok",
        text: "2 × riser + going is " + fmt(blondel) + " mm, inside the 600–650 mm band."
      });
    }
    var throat = Math.min(upper.throat, lower.throat);
    if (throat < 90) {
      warnings.push({ level: "bad", text: "Stringer throat is only " + fmt(throat) + " mm. Use a wider board so at least 90 mm remains." });
    } else if (throat < 120) {
      warnings.push({ level: "warn", text: "Stringer throat is " + fmt(throat) + " mm. 120 mm or more is kinder to the timber." });
    }
    if (!p.showRisers && openGap > 100) {
      warnings.push({
        level: "warn",
        text: "Open riser gap is " + fmt(openGap) + " mm. A 100 mm sphere should not pass; turn on riser boards if you want that closed."
      });
    }
    if (p.landingLock && Math.abs(landingStep - riser) > 1) {
      warnings.push({
        level: "ok",
        text: "Landing height is locked at " + fmt(landingHeight) + " mm, so the step onto the landing is " + fmt(landingStep) + " mm. The other risers stay " + fmt(riser) + " mm."
      });
      if (!p.showRisers && landingStep - p.treadThickness > 100) {
        warnings.push({
          level: "warn",
          text: "The open gap on the step onto the landing is " + fmt(landingStep - p.treadThickness) + " mm."
        });
      }
    }
    if (Math.abs(p.width - p.landingWidth) > 2) {
      warnings.push({
        level: "warn",
        text: "Upper flight width (" + fmt(p.width) + " mm) and landing width (" + fmt(p.landingWidth) + " mm) differ. Lower treads span the landing length."
      });
    }

    var frameTop = landingHeight - p.treadThickness;
    var frameBot = frameTop - SPEC.joistH;
    if (frameTop < SPEC.joistH + 40) {
      warnings.push({ level: "bad", text: "Landing is too low for a " + SPEC.joistH + " mm joist under a " + fmt(p.treadThickness) + " mm deck." });
    }

    var lowerTop = lower.yLastSup;
    var rimBottom = Math.min(frameBot, lowerTop - SPEC.rimLap);
    var rimDepth = frameTop - rimBottom;

    var headerBottom = upper.yLastSup - SPEC.headerLap;
    var headerTop = p.totalRise;
    var headerHeight = headerTop - headerBottom;
    var underside = p.totalRise - p.floorThickness;
    var lastTreadY = landingHeight + upperTreads * riser;
    var headerClear = underside - lastTreadY;

    if (headerClear < 2000) {
      warnings.push({
        level: "warn",
        text: "Loft underside is " + fmt(headerClear) + " mm above the last tread. The opening is drawn at the top riser so the soffit does not cover the flight. If joists continue over the stairs, headroom is short of 2000 mm."
      });
    } else {
      warnings.push({
        level: "ok",
        text: "With the opening at the top riser, the flight is not under the loft soffit."
      });
    }

    if (upper.tailDrop > 30) {
      warnings.push({
        level: "ok",
        text: "Upper stringer plumb cut hangs " + fmt(upper.tailDrop) + " mm below the landing. Fix it with a hanger to the landing rim; the tail is in open air, not in the floor."
      });
    }

    var zFirst = p.landingWidth + lowerTreads * going;
    var lowerRun = lowerTreads * going;

    /* ---------- visuals and parts ---------- */
    var visuals = [];
    var pieces = [];

    function addPiece(sectionT, sectionW, length, finishW, name, material) {
      pieces.push({
        t: sectionT,
        w: sectionW,
        length: Math.max(1, length),
        finishW: finishW || sectionW,
        name: name,
        material: material || "Softwood"
      });
    }

    function dk(t, w, len) {
      return roundMm(t) + "×" + roundMm(w) + "×" + roundMm(len);
    }

    function box(partId, min, size, explode, color, dimKey) {
      visuals.push({
        partId: partId,
        dimKey: dimKey,
        kind: "box",
        min: min,
        size: size,
        explode: explode,
        color: color
      });
    }

    var L = p.landingLength;
    var Wd = p.landingWidth;
    var jt = SPEC.joistT;
    var jd = SPEC.joistH;
    var post = SPEC.post;

    /* Ledgers and rims run between the four corner posts. Long wall is z = 0, window wall is x = 0. */
    var ledgerLongLen = Math.max(40, L - 2 * post);
    box("L1", [post, frameBot, 0], [ledgerLongLen, jd, jt], [0, 280, -260], COLORS.frame, dk(jt, jd, ledgerLongLen));
    addPiece(jt, jd, ledgerLongLen, jd, "Ledger, long wall", "C24 softwood");

    var ledgerWinLen = Math.max(40, Wd - 2 * post);
    box("L2", [0, frameBot, post], [jt, jd, ledgerWinLen], [-280, 240, 0], COLORS.frame, dk(jt, jd, ledgerWinLen));
    addPiece(jt, jd, ledgerWinLen, jd, "Ledger, window wall", "C24 softwood");

    var frontLen = Math.max(40, L - 2 * post);
    box("L3", [post, rimBottom, Wd - jt], [frontLen, rimDepth, jt], [0, -90, 380], COLORS.frame, dk(jt, roundMm(rimDepth), frontLen));
    addPiece(jt, roundMm(rimDepth), frontLen, roundMm(rimDepth), "Front rim", "C24 softwood");

    var sideLen = Math.max(40, Wd - 2 * post);
    box("L4", [L - jt, frameBot, post], [jt, jd, sideLen], [300, 90, 70], COLORS.frame, dk(jt, jd, sideLen));
    addPiece(jt, jd, sideLen, jd, "Side rim", "C24 softwood");

    var xJoist0 = post;
    var xJoist1 = L - post;
    var joistSpan = Math.max(0, xJoist1 - xJoist0);
    var spaces = Math.max(1, Math.round(joistSpan / 320));
    var step = joistSpan / spaces;
    var joistLen = Math.max(40, Wd - 2 * jt);
    var joistXs = [];
    for (var ji = 1; ji < spaces; ji++) {
      var cx = xJoist0 + ji * step;
      joistXs.push(cx - jt / 2);
    }
    for (var jq = 0; jq < joistXs.length; jq++) {
      box("L5", [joistXs[jq], frameBot, jt], [jt, jd, joistLen], [jq * 120, -340 - jq * 80, 70], COLORS.frame, dk(jt, jd, joistLen));
      addPiece(jt, jd, joistLen, jd, "Landing joist", "C24 softwood");
    }

    var postH = frameTop;
    var postPlaces = [
      [0, 0, 0, -240, -320, -240],
      [L - post, 0, 0, 220, -280, -240],
      [0, 0, Wd - post, -240, -260, 220],
      [L - post, 0, Wd - post, 200, -340, 200]
    ];
    for (var pp = 0; pp < postPlaces.length; pp++) {
      var q = postPlaces[pp];
      box("L6", [q[0], q[1], q[2]], [post, postH, post], [q[3], q[4], q[5]], COLORS.post, dk(post, post, postH));
      addPiece(post, post, postH, post, "Landing post", "C24 softwood");
    }

    var deckLen = Wd + p.nosing;
    var boardW = SPEC.deckBoardW;
    var deckSpan = L + treadExtra;
    var deckCount = Math.max(1, Math.ceil(deckSpan / boardW));
    var widths = [];
    for (var di = 0; di < deckCount; di++) {
      var w = Math.min(boardW, deckSpan - di * boardW);
      widths.push(w);
    }
    if (widths.length >= 2 && widths[widths.length - 1] < 25) {
      widths[widths.length - 2] += widths[widths.length - 1];
      widths.pop();
    }
    var deckX = 0;
    for (var db = 0; db < widths.length; db++) {
      box("L7", [deckX, frameTop, 0], [widths[db], p.treadThickness, deckLen], [db * 24, 680 + db * 90, 50], COLORS.deck, dk(p.treadThickness, widths[db], deckLen));
      addPiece(p.treadThickness, boardW, deckLen, widths[db], widths[db] < boardW - 1 ? "Deck board, rip to " + fmt(widths[db]) + " mm" : "Deck board", "Softwood");
      deckX += widths[db];
    }

    function placeStringers(flight, kind) {
      var count = p.stringerCount;
      var positions = [];
      var span = kind === "upper" ? p.width : L;
      positions.push(0);
      if (count === 3) positions.push((span - p.stringerThick) / 2);
      positions.push(span - p.stringerThick);

      for (var s = 0; s < positions.length; s++) {
        var pos = positions[s];
        var explode;
        if (kind === "upper") {
          if (s === 0) explode = [70, -90, -560];
          else if (s === positions.length - 1) explode = [140, 160, 620];
          else explode = [200, 420, 80];
          var worldPts = flight.pts.map(function (pt) {
            return [L + pt[0], pt[1]];
          });
          visuals.push({
            partId: "S1",
            dimKey: dk(p.stringerThick, p.stringerWidth, flight.stockLen),
            kind: "extrude",
            plane: "xy",
            points: worldPts,
            z0: pos,
            thick: p.stringerThick,
            explode: explode,
            color: COLORS.stringer
          });
        } else {
          if (s === 0) explode = [-860, 40, -40];
          else if (s === positions.length - 1) explode = [880, 90, 50];
          else explode = [0, 760, 0];
          var zy = flight.pts.map(function (pt) {
            return [zFirst - pt[0], pt[1]];
          });
          visuals.push({
            partId: "S2",
            dimKey: dk(p.stringerThick, p.stringerWidth, flight.stockLen),
            kind: "extrude",
            plane: "zy",
            points: zy,
            x0: pos,
            thick: p.stringerThick,
            explode: explode,
            color: COLORS.stringer
          });
        }
      }
    }

    placeStringers(upper, "upper");
    placeStringers(lower, "lower");
    for (var su = 0; su < p.stringerCount; su++) {
      addPiece(p.stringerThick, p.stringerWidth, upper.stockLen, p.stringerWidth, "Upper stringer", "C24 softwood");
    }
    for (var sl = 0; sl < p.stringerCount; sl++) {
      addPiece(p.stringerThick, p.stringerWidth, lower.stockLen, p.stringerWidth, "Lower stringer", "C24 softwood");
    }

    for (var ti = 1; ti <= upperTreads; ti++) {
      var x0 = L + (ti - 1) * going - p.nosing;
      var yTop = landingHeight + ti * riser;
      box(
        "T1",
        [x0, yTop - p.treadThickness, 0],
        [treadDepth, p.treadThickness, p.width],
        [30, 480 + ti * 70, 90],
        COLORS.tread,
        dk(p.treadThickness, treadDepth, p.width)
      );
      addPiece(p.treadThickness, treadDepth, p.width, treadDepth, "Upper tread", "Softwood");
    }

    for (var lt = 1; lt <= lowerTreads; lt++) {
      var runNose = (lt - 1) * going - p.nosing;
      var runBack = lt * going + treadExtra;
      var zBack = zFirst - runBack;
      var zFront = zFirst - runNose;
      var ly = lt * riser;
      box(
        "T2",
        [0, ly - p.treadThickness, zBack],
        [L, p.treadThickness, zFront - zBack],
        [0, 300 + lt * 130, 620],
        COLORS.tread,
        dk(p.treadThickness, treadDepth, L)
      );
      addPiece(p.treadThickness, treadDepth, L, treadDepth, "Lower tread", "Softwood");
    }

    /* "On the lower step": the board stands on the tread and stops at the
       underside of the tread above (rise minus tread). "Under the upper step":
       the board is fixed to that underside and continues down to the underside
       of the tread below, so the board is a full rise high. The first riser,
       off the floor, still stops on the floor. */
    function riserSpan(yBelow, rise, hasStepBelow) {
      if (riserOnTread || !hasStepBelow) {
        return { y: yBelow, h: rise - p.treadThickness };
      }
      return { y: yBelow - p.treadThickness, h: rise };
    }

    if (p.showRisers) {
      for (var ri = 1; ri <= upperTreads; ri++) {
        var rx = L + (ri - 1) * going;
        var ru = riserSpan(landingHeight + (ri - 1) * riser, riser, true);
        box("R1", [rx, ru.y, 0], [SPEC.riserThick, ru.h, p.width], [160, 140 + ri * 24, 70], COLORS.riser, dk(SPEC.riserThick, ru.h, p.width));
        addPiece(SPEC.riserThick, ru.h, p.width, ru.h, "Upper riser board", "Softwood");
      }
      for (var rj = 1; rj <= lowerTreads; rj++) {
        var rz = zFirst - (rj - 1) * going;
        var rl = riserSpan((rj - 1) * riser, riser, rj > 1);
        box("R2", [0, rl.y, rz - SPEC.riserThick], [L, rl.h, SPEC.riserThick], [70, 90, 260], COLORS.riser, dk(SPEC.riserThick, rl.h, L));
        addPiece(SPEC.riserThick, rl.h, L, rl.h, "Lower riser board", "Softwood");
      }
      var onto = riserSpan(lowerTreads * riser, landingStep, lowerTreads >= 1);
      if (onto.h > 20) {
        var oddStep = Math.abs(landingStep - riser) > 1;
        box(
          "R2",
          [0, onto.y, p.landingWidth - SPEC.riserThick],
          [L, onto.h, SPEC.riserThick],
          [70, 120, -160],
          COLORS.riser,
          dk(SPEC.riserThick, onto.h, L)
        );
        addPiece(SPEC.riserThick, onto.h, L, onto.h, oddStep ? "Step onto landing" : "Lower riser board", "Softwood");
      }
    }

    box(
      "F1",
      [p.wallLength, headerBottom, 0],
      [SPEC.headerThick, headerHeight, p.width],
      [400, 140, 0],
      COLORS.header,
      dk(SPEC.headerThick, roundMm(headerHeight), p.width)
    );
    addPiece(SPEC.headerThick, roundMm(headerHeight), p.width, roundMm(headerHeight), "Top header", "C24 softwood");

    var balusterSchedule = [];
    var handrail = null;
    var newels = [];

    if (p.balustrade) {
      var newel = SPEC.newel;
      var zc = p.width - newel / 2;
      var n1x = L - newel / 2;
      var n2x = p.wallLength + SPEC.headerThick + 10 + newel / 2;

      /* Nosing line: through the upper tread noses, slope riser/going.
         First nose is one nosing downhill of the first riser. */
      function pitchY(x) {
        var xNose = L - p.nosing;
        var yNose = landingHeight + riser;
        return yNose + (x - xNose) * (riser / going);
      }
      function railTop(x) {
        return pitchY(x) + p.handrailHeight;
      }
      function railCenter(x) {
        return railTop(x) - SPEC.railH / 2;
      }

      var n1h = railTop(n1x) + 50 - landingHeight;
      var n2h = railTop(n2x) + 50 - p.totalRise;
      box("N1", [n1x - newel / 2, landingHeight, zc - newel / 2], [newel, n1h, newel], [-120, 460, 340], COLORS.newel, dk(newel, newel, n1h));
      box("N2", [n2x - newel / 2, p.totalRise, zc - newel / 2], [newel, n2h, newel], [180, 460, 340], COLORS.newel, dk(newel, newel, n2h));
      addPiece(newel, newel, n1h, newel, "Bottom newel", "Softwood");
      addPiece(newel, newel, n2h, newel, "Top newel", "Softwood");
      newels = [
        { id: "N1", x: n1x, z: zc, y: landingHeight, h: n1h },
        { id: "N2", x: n2x, z: zc, y: p.totalRise, h: n2h }
      ];

      var span = p.wallLength - L;
      var nBal = Math.ceil(span / (p.balusterSize + p.maxGap) - 1);
      if (nBal < 2) nBal = 2;
      var spacing = span / (nBal + 1);
      var gap = spacing - p.balusterSize;

      var lengthMap = {};
      for (var bi = 1; bi <= nBal; bi++) {
        var bx = L + bi * spacing;
        var by = railCenter(bx) - SPEC.railH / 2;
        var base = treadTopAt(bx, L, going, landingHeight, riser, upperTreads, p.nosing);
        var blen = by - base;
        var key = String(roundMm(blen));
        if (!lengthMap[key]) lengthMap[key] = { length: roundMm(blen), qty: 0 };
        lengthMap[key].qty += 1;
        box(
          "B1",
          [bx - p.balusterSize / 2, base, zc - p.balusterSize / 2],
          [p.balusterSize, Math.max(20, blen), p.balusterSize],
          [(bi - nBal * 0.5) * 42, 860 + (bi % 2) * 55, 740],
          COLORS.baluster,
          dk(p.balusterSize, p.balusterSize, roundMm(blen))
        );
      }
      balusterSchedule = Object.keys(lengthMap).map(function (k) { return lengthMap[k]; })
        .sort(function (a, b) { return a.length - b.length; });
      for (var bs = 0; bs < balusterSchedule.length; bs++) {
        var row = balusterSchedule[bs];
        for (var bq = 0; bq < row.qty; bq++) {
          addPiece(p.balusterSize, p.balusterSize, row.length, p.balusterSize, "Baluster " + row.length + " mm", "Softwood");
        }
      }

      var railFrom = [n1x, railCenter(n1x), zc];
      var railTo = [n2x, railCenter(n2x), zc];
      var railLen = hypot(railTo[0] - railFrom[0], railTo[1] - railFrom[1]);
      visuals.push({
        partId: "H1",
        dimKey: dk(SPEC.railW, SPEC.railH, railLen),
        kind: "rail",
        from: railFrom,
        to: railTo,
        width: SPEC.railW,
        height: SPEC.railH,
        explode: [0, 1100, 820],
        color: COLORS.rail
      });
      addPiece(SPEC.railW, SPEC.railH, railLen, SPEC.railH, "Handrail", "Softwood");
      handrail = {
        from: railFrom,
        to: railTo,
        length: railLen,
        width: SPEC.railW,
        height: SPEC.railH,
        pitchDeg: pitchDeg,
        gap: gap,
        count: nBal
      };
    }

    /* Parts grouped for the list */
    var parts = groupParts(pieces);

    var stock = groupStock(pieces);

    annotateParts(parts, {
      going: going,
      pitchDeg: pitchDeg,
      upper: upper,
      lower: lower,
      upperTreads: upperTreads,
      lowerTreads: lowerTreads,
      treadDepth: treadDepth,
      nosing: p.nosing,
      showRisers: p.showRisers,
      riserSeat: p.riserSeat,
      riserThick: SPEC.riserThick,
      stringerCount: p.stringerCount,
      stringerThick: p.stringerThick
    });

    var noByKey = {};
    for (var pi = 0; pi < parts.length; pi++) {
      var partRow = parts[pi];
      noByKey[partRow.key] = partRow.no;
      if (partRow.thumb === "stringerU") partRow.profile = upper.pts;
      if (partRow.thumb === "stringerL") partRow.profile = lower.pts;
    }
    for (var vi = 0; vi < visuals.length; vi++) {
      visuals[vi].partNo = noByKey[visuals[vi].dimKey] || "";
    }

    var fasteners = fastenerList(p, {
      joists: joistXs.length,
      deckBoards: widths.length,
      upperTreads: upperTreads,
      lowerTreads: lowerTreads,
      balusters: handrail ? handrail.count : 0,
      ledgerLen: ledgerLongLen + ledgerWinLen
    });

    var treadTop = landingHeight + upperTreads * riser;

    return {
      ok: true,
      params: p,
      spec: SPEC,
      colors: COLORS,
      riser: riser,
      going: going,
      pitchDeg: pitchDeg,
      blondel: blondel,
      landingHeight: landingHeight,
      landingStep: landingStep,
      landingLocked: p.landingLock,
      upperRisers: upperRisers,
      upperTreads: upperTreads,
      upperRun: upperRun,
      lowerRisers: lowerRisers,
      lowerTreads: lowerTreads,
      lowerRun: lowerRun,
      treadDepth: treadDepth,
      openGap: openGap,
      throat: throat,
      notchPerp: notchPerp,
      zFirst: zFirst,
      frameTop: frameTop,
      frameBot: frameBot,
      rimBottom: rimBottom,
      rimDepth: rimDepth,
      headerBottom: headerBottom,
      headerTop: headerTop,
      headerHeight: headerHeight,
      underside: underside,
      lastTreadY: lastTreadY,
      headerClear: headerClear,
      upper: upper,
      lower: lower,
      warnings: warnings,
      visuals: visuals,
      parts: parts,
      stock: stock,
      fasteners: fasteners,
      noByKey: noByKey,
      balusterSchedule: balusterSchedule,
      handrail: handrail,
      newels: newels,
      joistXs: joistXs,
      joistLen: joistLen,
      deckWidths: widths,
      deckLen: deckLen,
      room: {
        wallX: Math.max(p.wallLength + 900, L + upperRun + 900),
        wallZ: Math.max(zFirst + p.nosing + 900, Wd + 1400),
        height: p.totalRise
      }
    };
  }

  function treadTopAt(x, landingLength, going, landingHeight, riser, nTread, nosing) {
    var best = landingHeight;
    for (var i = 1; i <= nTread; i++) {
      var xA = landingLength + (i - 1) * going - nosing;
      var xB = landingLength + i * going;
      if (x >= xA - 0.1 && x <= xB + 0.1) {
        var y = landingHeight + i * riser;
        if (y > best) best = y;
      }
    }
    return best;
  }

  function groupParts(pieces) {
    var map = {};
    var order = [];
    for (var i = 0; i < pieces.length; i++) {
      var pc = pieces[i];
      var key = roundMm(pc.t) + "×" + roundMm(pc.finishW) + "×" + roundMm(pc.length);
      if (!map[key]) {
        map[key] = {
          key: key,
          qty: 0,
          t: pc.t,
          w: roundMm(pc.finishW),
          stockW: pc.w,
          length: roundMm(pc.length),
          material: pc.material,
          roles: {},
          roleOrder: []
        };
        order.push(key);
      }
      var row = map[key];
      row.qty += 1;
      if (!row.roles[pc.name]) row.roleOrder.push(pc.name);
      row.roles[pc.name] = (row.roles[pc.name] || 0) + 1;
      if (row.material !== pc.material) row.material = row.material + " / " + pc.material;
    }
    var rows = order.map(function (key) { return map[key]; });
    rows.sort(function (a, b) {
      var d = rankOf(a) - rankOf(b);
      if (d) return d;
      return a.length - b.length;
    });
    for (var n = 0; n < rows.length; n++) {
      var part = rows[n];
      part.no = String(n + 1);
      part.id = part.no;
      part.name = displayName(part);
      part.useNote = "";
      if (part.roleOrder.length > 1) {
        part.useNote = part.roleOrder.map(function (name) {
          return part.roles[name] + " × " + name;
        }).join(". ") + ".";
      }
      part.thumb = thumbOf(part);
    }
    return rows;
  }

  function rankOf(row) {
    var best = 200;
    for (var i = 0; i < row.roleOrder.length; i++) {
      var name = row.roleOrder[i];
      var r = ROLE_RANK[name];
      if (name.indexOf("Baluster") === 0) r = 90;
      if (name.indexOf("Deck") === 0) r = 35;
      if (r != null && r < best) best = r;
    }
    return best;
  }

  var ROLE_RANK = {
    "Ledger, long wall": 10,
    "Ledger, window wall": 11,
    "Front rim": 12,
    "Side rim": 13,
    "Landing joist": 20,
    "Landing post": 30,
    "Upper stringer": 40,
    "Lower stringer": 41,
    "Upper tread": 50,
    "Lower tread": 51,
    "Upper riser board": 55,
    "Lower riser board": 56,
    "Top header": 60,
    "Bottom newel": 70,
    "Top newel": 71,
    "Handrail": 80
  };

  function displayName(row) {
    var names = row.roleOrder;
    if (names.length === 1) return names[0];
    var stems = names.map(function (n) {
      return n.replace(/^(Upper|Lower|Bottom|Top)\s+/i, "");
    });
    var stem0 = stems[0];
    if (stems.every(function (s) { return s.toLowerCase() === stem0.toLowerCase(); })) {
      return stem0.charAt(0).toUpperCase() + stem0.slice(1);
    }
    return names.join(" / ");
  }

  function thumbOf(part) {
    var joined = part.roleOrder.join(" ");
    if (/Handrail/i.test(joined)) return "rail";
    if (/newel|post/i.test(joined)) return "post";
    if (/Upper stringer/i.test(joined) && part.roleOrder.length === 1) return "stringerU";
    if (/Lower stringer/i.test(joined) && part.roleOrder.length === 1) return "stringerL";
    if (/stringer/i.test(joined)) return "stringerU";
    return "board";
  }

  function treadNote(info) {
    if (info.showRisers && info.riserSeat === "top") {
      return "Depth is going " + fmt(info.going) + " plus nosing " + fmt(info.nosing) + " plus the " + fmt(info.riserThick) + " mm riser. The board runs back to the inner face of the riser, which stands on this step.";
    }
    if (info.showRisers) {
      return "Depth is going " + fmt(info.going) + " plus nosing " + fmt(info.nosing) + " mm. The board ends at the front of the riser, which is fixed under the step above.";
    }
    return "Depth is going " + fmt(info.going) + " plus nosing " + fmt(info.nosing) + " mm. Square edge.";
  }

  function annotateParts(parts, info) {
    var byName = {
      "Front rim": "Deeper than the joists so it laps the lower stringers by " + SPEC.rimLap + " mm.",
      "Landing post": "One at each corner, down to the floor and up to the underside of the deck. Shorten on site by the post-base height.",
      "Deck board": "Laid from the long wall toward the room. The extra length is the " + fmt(info.nosing) + " mm nosing.",
      "Upper stringer": info.upperTreads + " goings at " + fmt(info.going) + " mm. Pitch " + fmt(info.pitchDeg) + "°. Throat " + fmt(info.upper.throat) + " mm. Cut " + info.stringerCount + ".",
      "Lower stringer": info.lowerTreads + " goings at " + fmt(info.going) + " mm. Level foot " + fmt(info.lower.foot ? info.lower.foot.length : 0) + " mm. Cut " + info.stringerCount + ".",
      "Upper tread": treadNote(info),
      "Lower tread": treadNote(info) + " Length spans the landing.",
      "Top header": "Laps the upper stringers. Confirm the height against the existing joists before cutting.",
      "Handrail": "Both ends cut plumb at " + fmt(info.pitchDeg) + "°.",
      "Bottom newel": "Stands on the landing at the open corner.",
      "Top newel": "Stands on the loft floor, just past the header.",
      "Upper riser board": info.riserSeat === "top"
        ? "Stands on the tread below. Height is the riser minus the tread."
        : "Fixed under the tread above. The board is a full riser high, from the underside of the step below to the underside of this step.",
      "Lower riser board": info.riserSeat === "top"
        ? "Stands on the tread below. Height is the riser minus the tread. The first one stands on the floor."
        : "Fixed under the tread above and down to the underside of the tread below, so the board is a full riser high. The first one, off the floor, is shorter by the tread thickness.",
      "Step onto landing": "The one riser that brings the flight up to the locked landing height. The other risers stay equal."
    };
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      var bits = [];
      if (part.useNote) bits.push(part.useNote);
      var seen = {};
      for (var r = 0; r < part.roleOrder.length; r++) {
        var text = byName[part.roleOrder[r]];
        if (part.roleOrder[r].indexOf("Baluster") === 0) {
          text = "Square cuts. Clear length from the top of the tread to the underside of the rail.";
        }
        if (!text) continue;
        var prevKeys = Object.keys(seen);
        for (var pk = 0; pk < prevKeys.length; pk++) {
          if (text.indexOf(prevKeys[pk]) === 0) text = text.slice(prevKeys[pk].length).replace(/^\s+/, "");
        }
        if (text && !seen[text]) {
          seen[text] = true;
          bits.push(text);
        }
      }
      part.note = bits.join(" ");
    }
  }

  function groupStock(pieces) {
    var map = {};
    var order = [];
    for (var i = 0; i < pieces.length; i++) {
      var pc = pieces[i];
      var key = pc.t + "×" + pc.w;
      if (!map[key]) {
        map[key] = { section: key, t: pc.t, w: pc.w, material: pc.material, names: {}, lengths: [] };
        order.push(key);
      }
      map[key].lengths.push(pc.length);
      map[key].names[pc.name] = (map[key].names[pc.name] || 0) + 1;
    }
    return order.map(function (key) {
      var g = map[key];
      var boards = packBoards(g.lengths);
      var purchased = 0;
      var cutSum = 0;
      for (var b = 0; b < boards.length; b++) {
        purchased += boards[b].length;
        for (var c = 0; c < boards[b].cuts.length; c++) cutSum += boards[b].cuts[c];
      }
      var names = Object.keys(g.names).map(function (n) { return g.names[n] + " × " + n; });
      return {
        section: g.section,
        material: g.material,
        names: names,
        boards: boards,
        purchased: purchased,
        cutWithWaste: cutSum,
        offcut: purchased - cutSum
      };
    });
  }

  function fastenerList(p, counts) {
    var anchors = Math.ceil(counts.ledgerLen / 400) + 2;
    var treadScrews = (counts.upperTreads + counts.lowerTreads) * p.stringerCount * 2;
    var deckScrews = counts.deckBoards * (counts.joists + 2) * 2;
    var list = [
      { name: "Post base", spec: "90×90 mm galvanised", qty: 4, note: "One under each landing post. Shorten the post by the base height." },
      { name: "Lower stringer shoe", spec: "Stair shoe or 50×50×5 angle", qty: p.stringerCount, note: "Level foot to the concrete." },
      { name: "Upper stringer hanger", spec: "Joist hanger or 50×50×5 angle", qty: p.stringerCount, note: "Plumb face at the landing edge, into the landing rim." },
      { name: "Header bolts", spec: "M10 × 120 coach bolt", qty: p.stringerCount * 2, note: "Stringer to header. Confirm the joists on site before drilling." },
      { name: "Lower stringer screws", spec: "5×90 mm structural", qty: p.stringerCount * 4, note: "Plumb face into the front rim." },
      { name: "Ledger anchors", spec: "10×100 mm masonry anchor", qty: anchors, note: "About every 400 mm into solid masonry." },
      { name: "Tread screws", spec: "5×70 mm", qty: treadScrews, note: "Two per stringer per tread. Pilot the holes." },
      { name: "Deck screws", spec: "5×70 mm", qty: deckScrews, note: "Into joists and rims." },
      { name: "Frame screws", spec: "5×90 mm", qty: (counts.joists + 4) * 4, note: "Joists to ledgers and rims." }
    ];
    if (p.showRisers) {
      list.push({
        name: "Riser screws",
        spec: "4×50 mm",
        qty: (counts.upperTreads + counts.lowerTreads) * 4,
        note: p.riserSeat === "top"
          ? "The riser stands on the lower tread. Screw it down into that tread."
          : "The riser reaches the underside of the tread below. Screw it up into the tread above and to that underside."
      });
    }
    if (p.balustrade) {
      list.push({ name: "Baluster fixings", spec: "4×60 mm or 12 mm dowel", qty: counts.balusters * 2, note: "Foot into the tread, top into the rail. Pilot both." });
      list.push({ name: "Newel bolts", spec: "M10 × 120", qty: 4, note: "Two per newel, into the landing and the loft floor." });
    }
    return list;
  }

  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function scale(v, s) {
    return [v[0] * s, v[1] * s, v[2] * s];
  }

  function add3(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }

  function railCorners(v) {
    var f = v.from;
    var t = v.to;
    var dx = t[0] - f[0];
    var dy = t[1] - f[1];
    var dz = t[2] - f[2];
    var len = hypot(hypot(dx, dy), dz) || 1;
    var ax = [dx / len, dy / len, dz / len];
    var side = cross(ax, [0, 1, 0]);
    var sl = hypot(hypot(side[0], side[1]), side[2]);
    if (sl < 1e-6) side = [1, 0, 0];
    else side = scale(side, 1 / sl);
    var up = cross(side, ax);
    var ul = hypot(hypot(up[0], up[1]), up[2]) || 1;
    up = scale(up, 1 / ul);
    var hw = v.width / 2;
    var hh = v.height / 2;
    var corners = [];
    var signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (var end = 0; end < 2; end++) {
      var origin = end === 0 ? f : t;
      for (var s = 0; s < 4; s++) {
        var p = add3(origin, add3(scale(side, signs[s][0] * hw), scale(up, signs[s][1] * hh)));
        corners.push(p);
      }
    }
    return corners;
  }

  function visualCorners(v) {
    if (v.kind === "box") {
      var x = v.min[0], y = v.min[1], z = v.min[2];
      var sx = v.size[0], sy = v.size[1], sz = v.size[2];
      return [
        [x, y, z], [x + sx, y, z], [x + sx, y + sy, z], [x, y + sy, z],
        [x, y, z + sz], [x + sx, y, z + sz], [x + sx, y + sy, z + sz], [x, y + sy, z + sz]
      ];
    }
    if (v.kind === "rail") return railCorners(v);
    if (v.kind === "extrude") {
      var pts = v.points;
      var corners = [];
      if (v.plane === "xy") {
        for (var i = 0; i < pts.length; i++) {
          corners.push([pts[i][0], pts[i][1], v.z0]);
          corners.push([pts[i][0], pts[i][1], v.z0 + v.thick]);
        }
      } else {
        for (var j = 0; j < pts.length; j++) {
          corners.push([v.x0, pts[j][1], pts[j][0]]);
          corners.push([v.x0 + v.thick, pts[j][1], pts[j][0]]);
        }
      }
      return corners;
    }
    return [];
  }

  function wireSegments(v, factor) {
    var ex = v.explode[0] * factor;
    var ey = v.explode[1] * factor;
    var ez = v.explode[2] * factor;
    var segs = [];
    function add(a, b) {
      segs.push([
        [a[0] + ex, a[1] + ey, a[2] + ez],
        [b[0] + ex, b[1] + ey, b[2] + ez]
      ]);
    }
    if (v.kind === "box" || v.kind === "rail") {
      var c = v.kind === "box" ? visualCorners(v) : railCorners(v);
      var edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
      if (v.kind === "rail") {
        /* railCorners is 4 at start then 4 at end, same order */
      }
      for (var e = 0; e < edges.length; e++) add(c[edges[e][0]], c[edges[e][1]]);
      return segs;
    }
    if (v.kind === "extrude") {
      var pts = v.points;
      var n = pts.length;
      function at(i, side) {
        if (v.plane === "xy") {
          return [pts[i][0], pts[i][1], v.z0 + side * v.thick];
        }
        return [v.x0 + side * v.thick, pts[i][1], pts[i][0]];
      }
      for (var side = 0; side < 2; side++) {
        for (var i = 0; i < n; i++) add(at(i, side), at((i + 1) % n, side));
      }
      for (var k = 0; k < n; k++) add(at(k, 0), at(k, 1));
      return segs;
    }
    return segs;
  }

  function visualFaces(v, factor) {
    var ex = v.explode[0] * factor;
    var ey = v.explode[1] * factor;
    var ez = v.explode[2] * factor;
    var faces = [];
    function push(pts) {
      var moved = [];
      for (var i = 0; i < pts.length; i++) {
        moved.push([pts[i][0] + ex, pts[i][1] + ey, pts[i][2] + ez]);
      }
      faces.push(moved);
    }
    if (v.kind === "box" || v.kind === "rail") {
      var c = v.kind === "box" ? visualCorners(v) : railCorners(v);
      var sets = [
        [0, 1, 2, 3],
        [4, 7, 6, 5],
        [0, 4, 5, 1],
        [1, 5, 6, 2],
        [2, 6, 7, 3],
        [3, 7, 4, 0]
      ];
      for (var s = 0; s < sets.length; s++) {
        var face = [];
        for (var k = 0; k < sets[s].length; k++) face.push(c[sets[s][k]]);
        push(face);
      }
      return faces;
    }
    if (v.kind === "extrude") {
      var pts = v.points;
      var n = pts.length;
      function at(i, side) {
        if (v.plane === "xy") return [pts[i][0], pts[i][1], v.z0 + side * v.thick];
        return [v.x0 + side * v.thick, pts[i][1], pts[i][0]];
      }
      var front = [];
      var back = [];
      for (var i = 0; i < n; i++) {
        front.push(at(i, 1));
        back.push(at(n - 1 - i, 0));
      }
      push(front);
      push(back);
      for (var e = 0; e < n; e++) {
        push([at(e, 0), at((e + 1) % n, 0), at((e + 1) % n, 1), at(e, 1)]);
      }
      return faces;
    }
    return faces;
  }

  function visualCentroid(v, factor) {
    var corners = visualCorners(v);
    var c = [0, 0, 0];
    if (!corners.length) return c;
    for (var i = 0; i < corners.length; i++) {
      c[0] += corners[i][0];
      c[1] += corners[i][1];
      c[2] += corners[i][2];
    }
    c[0] = c[0] / corners.length + v.explode[0] * factor;
    c[1] = c[1] / corners.length + v.explode[1] * factor;
    c[2] = c[2] / corners.length + v.explode[2] * factor;
    return c;
  }

  return {
    SPEC: SPEC,
    COLORS: COLORS,
    defaultParams: defaultParams,
    computeStair: computeStair,
    fmt: fmt,
    wireSegments: wireSegments,
    visualFaces: visualFaces,
    visualCentroid: visualCentroid,
    visualCorners: visualCorners
  };
});
