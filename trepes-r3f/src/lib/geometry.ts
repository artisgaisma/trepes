import { dimKey, fmtMm, sanitize } from "./params";
import type {
  CutRow,
  FlightGeom,
  PartGroup,
  StairParams,
  StairResult,
  Vec3,
  Visual,
} from "./types";

const COLORS = {
  tread: "#c4a574",
  stringer: "#a67c52",
  frame: "#8d6b4a",
  post: "#6f5138",
  deck: "#d4b483",
  baluster: "#ead7b8",
  rail: "#b08968",
  newel: "#5c4632",
  header: "#4e3d30",
  riser: "#ddc7a2",
  wall: "#e8dfd0",
  window: "#8ab4c8",
};

const JOIST_T = 50;
const JOIST_H = 150;
const POST = 90;
const NEWEL = 90;
const RAIL_W = 45;
const RAIL_H = 70;
const OSB = 22;
const HEADER_T = 50;
const HEADER_LAP = 80;

function hypot(a: number, b: number) {
  return Math.sqrt(a * a + b * b);
}

function distPointSeg(
  p: [number, number],
  a: [number, number],
  b: [number, number],
) {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const len2 = vx * vx + vy * vy;
  let t = len2 ? ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const dx = p[0] - (a[0] + t * vx);
  const dy = p[1] - (a[1] + t * vy);
  return hypot(dx, dy);
}

function clipAbove(pts: [number, number][], yMin: number) {
  const inside = (p: [number, number]) => p[1] >= yMin - 1e-6;
  const intersect = (a: [number, number], b: [number, number]): [number, number] => {
    const dy = b[1] - a[1];
    const t = Math.abs(dy) < 1e-9 ? 0 : (yMin - a[1]) / dy;
    return [a[0] + (b[0] - a[0]) * t, yMin];
  };
  const output: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const prev = pts[(i + pts.length - 1) % pts.length];
    const curIn = inside(cur);
    const prevIn = inside(prev);
    if (curIn) {
      if (!prevIn) output.push(intersect(prev, cur));
      output.push(cur);
    } else if (prevIn) {
      output.push(intersect(prev, cur));
    }
  }
  return dedupe(output);
}

function dedupe(pts: [number, number][]) {
  const out: [number, number][] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.abs(q[0] - p[0]) > 0.05 || Math.abs(q[1] - p[1]) > 0.05) {
      out.push(p);
    }
  }
  if (out.length > 2) {
    const a = out[0];
    const b = out[out.length - 1];
    if (Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) < 0.05) out.pop();
  }
  return out;
}

function slopeExtent(pts: [number, number][], ux: number, uy: number) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    const s = p[0] * ux + p[1] * uy;
    if (s < min) min = s;
    if (s > max) max = s;
  }
  return max - min;
}

function buildFlight(o: {
  y0: number;
  g: number;
  r: number;
  t: number;
  nTread: number;
  /** Risers in this flight. Default nTread + 1 (finish on upper floor). Pass nTread when the last tread is flush with the finish height. */
  nRiser?: number;
  boardWidth: number;
  floorY: number;
  name: string;
}): FlightGeom {
  const { y0, g, r, t, nTread, boardWidth, floorY, name } = o;
  const nRiser = o.nRiser ?? nTread + 1;
  const runTop = nTread * g;
  const y1 = y0 + nRiser * r;
  const hyp = hypot(g, r);
  const notchPerp = (r * g) / hyp;
  const throatNom = boardWidth - notchPerp;
  const pitch = Math.atan2(r, g);
  const ux = g / hyp;
  const uy = r / hyp;
  const px = uy;
  const py = -ux;

  const icRun = g;
  const icY = y0 + r - t;
  const bx = icRun + throatNom * px;
  const by = icY + throatNom * py;

  const yBottom = (run: number) => {
    const s = (run - bx) / ux;
    return by + uy * s;
  };

  const yBot0 = yBottom(0);
  const yBotTop = yBottom(runTop);
  const saw: [number, number][] = [];
  const inners: [number, number][] = [];
  for (let i = 1; i <= nTread; i++) {
    const ySup = y0 + i * r - t;
    saw.push([(i - 1) * g, ySup]);
    saw.push([i * g, ySup]);
    inners.push([i * g, ySup]);
  }

  let pts: [number, number][] = [[0, yBot0], ...saw, [runTop, yBotTop]];
  if (yBot0 < floorY - 0.5 || yBotTop < floorY - 0.5) {
    pts = clipAbove(pts, floorY);
  }

  const bottomEdges: [[number, number], [number, number]][] = [];
  if (pts.length >= 2) {
    bottomEdges.push([pts[pts.length - 1], pts[0]]);
  }

  let throat = Infinity;
  for (const inner of inners) {
    for (const edge of bottomEdges) {
      const d = distPointSeg(inner, edge[0], edge[1]);
      if (d < throat) throat = d;
    }
  }
  if (!Number.isFinite(throat)) throat = throatNom;

  const stockLen = slopeExtent(pts, ux, uy);

  return {
    name,
    pts,
    throat,
    pitchDeg: (pitch * 180) / Math.PI,
    stockLen,
    runTop,
    y0,
    y1,
    g,
    r,
    nTread,
    nRiser,
  };
}

function groupCuts(rows: Omit<CutRow, "id" | "qty">[]): CutRow[] {
  const map = new Map<string, CutRow>();
  let n = 1;
  for (const row of rows) {
    const key = `${row.group}|${row.name}|${row.cut}|${row.angle ?? ""}`;
    const existing = map.get(key);
    if (existing) {
      existing.qty += 1;
    } else {
      map.set(key, {
        id: `P${String(n++).padStart(2, "0")}`,
        qty: 1,
        ...row,
      });
    }
  }
  return [...map.values()];
}

export function computeStair(raw?: Partial<StairParams>): StairResult {
  const p = sanitize(raw ?? {});
  const warnings: StairModelWarnings = [];

  if (p.risersToLanding >= p.totalRisers - 1) {
    return {
      ok: false,
      error:
        "Leave at least two risers above the landing. Lower the risers-to-landing count, or raise the total.",
    };
  }

  const upperRisers = p.totalRisers - p.risersToLanding;
  // Last tread walking surface ends at totalRise (2nd floor / loft), so one tread per upper riser.
  const upperTreads = upperRisers;
  const lowerRisers = p.risersToLanding;
  const lowerTreads = lowerRisers - 1;
  const upperRun = p.wallLength - p.landingLength;

  if (upperRun < 400) {
    return {
      ok: false,
      error:
        "The landing is longer than the wall allows. Shorten the landing or lengthen the wall.",
    };
  }
  if (upperTreads < 1) {
    return { ok: false, error: "The upper flight needs at least one tread." };
  }

  const going = upperRun / upperTreads;
  let landingHeight: number;
  let riser: number;
  let landingStep: number;

  if (!p.landingLock) {
    riser = p.totalRise / p.totalRisers;
    landingHeight = lowerRisers * riser;
    landingStep = riser;
  } else {
    landingHeight = p.landingHeight;
    if (landingHeight < 250 || landingHeight > p.totalRise - 400) {
      return {
        ok: false,
        error:
          "Landing height has to sit between the floor and the loft, with room left for both flights.",
      };
    }
    riser = (p.totalRise - landingHeight) / upperRisers;
    landingStep = landingHeight - lowerTreads * riser;
    if (riser < 80 || landingStep < 80) {
      return {
        ok: false,
        error:
          "That landing height makes a riser shorter than 80 mm. Change the height or the number of risers.",
      };
    }
  }

  const pitch = Math.atan2(riser, going);
  const pitchDeg = (pitch * 180) / Math.PI;
  const blondel = 2 * riser + going;
  const hyp = hypot(going, riser);
  const notchPerp = (riser * going) / hyp;
  const treadDepth = going + p.nosing;

  if (going < 80) {
    return {
      ok: false,
      error:
        "The going is under 80 mm. Lengthen the wall, shrink the landing, or use fewer risers.",
    };
  }
  if (p.stringerWidth <= notchPerp + 50) {
    return {
      ok: false,
      error: `Stringer board is too narrow for this rise and going. Need at least ${fmtMm(notchPerp + 90)} mm wide.`,
    };
  }

  const upper = buildFlight({
    y0: landingHeight,
    g: going,
    r: riser,
    t: p.treadThickness,
    nTread: upperTreads,
    nRiser: upperRisers,
    boardWidth: p.stringerWidth,
    floorY: 0,
    name: "Upper flight",
  });
  const lower = buildFlight({
    y0: 0,
    g: going,
    r: riser,
    t: p.treadThickness,
    nTread: lowerTreads,
    boardWidth: p.stringerWidth,
    floorY: 0,
    name: "Lower flight",
  });

  if (pitchDeg > 40) {
    warnings.push({
      level: "warn",
      text: `Pitch is ${fmtMm(pitchDeg)}°. A comfortable stair is usually 40° or under.`,
    });
  }
  if (upper.throat < 102) {
    warnings.push({
      level: upper.throat < 90 ? "bad" : "warn",
      text: `Upper stringer waist is ${fmtMm(upper.throat)} mm (brief target ≥ 102 mm).`,
    });
  } else {
    warnings.push({
      level: "ok",
      text: `Upper stringer waist ${fmtMm(upper.throat)} mm ≥ 102 mm.`,
    });
  }
  warnings.push({
    level: blondel >= 600 && blondel <= 650 ? "ok" : "warn",
    text: `2 × riser + going = ${fmtMm(blondel)} mm (comfort band 600–650).`,
  });

  const visuals: Visual[] = [];
  const cutPieces: Omit<CutRow, "id" | "qty">[] = [];

  const addCut = (
    group: string,
    name: string,
    thickness: number,
    width: number,
    length: number,
    material: string,
    angle?: string,
  ) => {
    cutPieces.push({
      group,
      name,
      thickness,
      width,
      length: Math.max(1, length),
      cut: dimKey(thickness, width, length),
      angle,
      material,
    });
  };

  const box = (
    id: string,
    name: string,
    group: PartGroup,
    min: Vec3,
    size: Vec3,
    explode: Vec3,
    color: string,
    cut: string,
    angle?: string,
  ) => {
    visuals.push({
      kind: "box",
      id,
      name,
      group,
      min,
      size,
      explode,
      color,
      cut,
      angle,
    });
  };

  const L = p.landingLength;
  const Wd = p.landingWidth;
  const frameTop = landingHeight - p.treadThickness;
  const frameBot = frameTop - JOIST_H;
  const osbTop = frameTop;
  const finishedTop = landingHeight;

  /* ---- Landing frame (brief: 2 rim 95×15×5, 3 inner 85×15×5, 4 posts) ---- */
  const rimLong = Math.max(40, L);
  const innerJoistLen = Math.max(40, Wd - 2 * JOIST_T);

  // Long wall rim (z=0)
  box(
    "L-rim-long",
    "Rim joist, long wall",
    "landing",
    [0, frameBot, 0],
    [rimLong, JOIST_H, JOIST_T],
    [0, 280, -260],
    COLORS.frame,
    dimKey(JOIST_T, JOIST_H, rimLong),
  );
  addCut("Landing", "Rim joist", JOIST_T, JOIST_H, rimLong, "C24 softwood");

  // Front rim (z = Wd)
  box(
    "L-rim-front",
    "Rim joist, front",
    "landing",
    [0, frameBot, Wd - JOIST_T],
    [rimLong, JOIST_H, JOIST_T],
    [0, -90, 380],
    COLORS.frame,
    dimKey(JOIST_T, JOIST_H, rimLong),
  );
  addCut("Landing", "Rim joist", JOIST_T, JOIST_H, rimLong, "C24 softwood");

  // 3 inner joists spanning Z
  for (let ji = 0; ji < 3; ji++) {
    const x = ((ji + 1) * L) / 4 - JOIST_T / 2;
    box(
      `L-joist-${ji}`,
      "Landing joist",
      "landing",
      [x, frameBot, JOIST_T],
      [JOIST_T, JOIST_H, innerJoistLen],
      [ji * 120, -340 - ji * 80, 70],
      COLORS.frame,
      dimKey(JOIST_T, JOIST_H, innerJoistLen),
    );
    addCut(
      "Landing",
      "Inner joist",
      JOIST_T,
      JOIST_H,
      innerJoistLen,
      "C24 softwood",
    );
  }

  const postH = Math.max(40, frameBot);
  const postPlaces: Vec3[] = [
    [0, 0, 0],
    [L - POST, 0, 0],
    [0, 0, Wd - POST],
    [L - POST, 0, Wd - POST],
  ];
  const postExplode: Vec3[] = [
    [-240, -320, -240],
    [220, -280, -240],
    [-240, -260, 220],
    [200, -340, 200],
  ];
  postPlaces.forEach((pos, i) => {
    box(
      `L-post-${i}`,
      "Landing corner post",
      "landing",
      pos,
      [POST, postH, POST],
      postExplode[i],
      COLORS.post,
      dimKey(POST, POST, postH),
    );
    addCut("Landing", "Corner post", POST, POST, postH, "C24 softwood");
  });

  // OSB deck
  box(
    "L-osb",
    "Landing OSB",
    "landing",
    [0, osbTop - OSB, 0],
    [L, OSB, Wd],
    [0, 520, 40],
    COLORS.deck,
    dimKey(OSB, L, Wd),
  );
  addCut("Landing", "OSB deck", OSB, L, Wd, "OSB");

  // Finished top with nosing into room (brief 95×97×4)
  const deckZ = Wd + p.nosing;
  box(
    "L-top",
    "Landing finished top",
    "landing",
    [0, finishedTop - p.treadThickness, 0],
    [L, p.treadThickness, deckZ],
    [0, 680, 50],
    COLORS.tread,
    dimKey(p.treadThickness, L, deckZ),
  );
  addCut(
    "Landing",
    "Finished landing top",
    p.treadThickness,
    L,
    deckZ,
    "Softwood",
  );

  const zFirst = p.landingWidth + lowerTreads * going;
  const angleStr = `${fmtMm(pitchDeg)}°`;

  /* ---- Lower stringers (ZY plane, run decreasing Z from zFirst) ---- */
  const lowerSpan = L;
  const lowerPos: number[] = [0];
  if (p.stringerCount === 3) lowerPos.push((lowerSpan - p.stringerThick) / 2);
  lowerPos.push(lowerSpan - p.stringerThick);

  lowerPos.forEach((x0, s) => {
    const zy = lower.pts.map(
      (pt): [number, number] => [zFirst - pt[0], pt[1]],
    );
    const explode: Vec3 =
      s === 0
        ? [-860, 40, -40]
        : s === lowerPos.length - 1
          ? [880, 90, 50]
          : [0, 760, 0];
    visuals.push({
      kind: "extrude",
      id: `S-lower-${s}`,
      name: "Lower stringer",
      group: "lower",
      plane: "zy",
      points: zy,
      offset: x0,
      thick: p.stringerThick,
      explode,
      color: COLORS.stringer,
      cut: dimKey(p.stringerThick, p.stringerWidth, lower.stockLen),
      angle: angleStr,
    });
    addCut(
      "Lower flight",
      "Lower stringer",
      p.stringerThick,
      p.stringerWidth,
      lower.stockLen,
      "C24 softwood",
      angleStr,
    );
  });

  /* ---- Upper stringers (XY plane, X from L) ---- */
  const upperPos: number[] = [0];
  if (p.stringerCount === 3) upperPos.push((p.width - p.stringerThick) / 2);
  upperPos.push(p.width - p.stringerThick);

  upperPos.forEach((z0, s) => {
    const worldPts = upper.pts.map(
      (pt): [number, number] => [L + pt[0], pt[1]],
    );
    const explode: Vec3 =
      s === 0
        ? [70, -90, -560]
        : s === upperPos.length - 1
          ? [140, 160, 620]
          : [200, 420, 80];
    visuals.push({
      kind: "extrude",
      id: `S-upper-${s}`,
      name: "Upper stringer",
      group: "upper",
      plane: "xy",
      points: worldPts,
      offset: z0,
      thick: p.stringerThick,
      explode,
      color: COLORS.stringer,
      cut: dimKey(p.stringerThick, p.stringerWidth, upper.stockLen),
      angle: angleStr,
    });
    addCut(
      "Upper flight",
      "Upper stringer",
      p.stringerThick,
      p.stringerWidth,
      upper.stockLen,
      "C24 softwood",
      angleStr,
    );
  });

  /* ---- Lower treads ---- */
  for (let lt = 1; lt <= lowerTreads; lt++) {
    const runNose = (lt - 1) * going - p.nosing;
    const runBack = lt * going;
    const zBack = zFirst - runBack;
    const zFront = zFirst - runNose;
    const ly = lt * riser;
    const depth = zFront - zBack;
    box(
      `T-lower-${lt}`,
      `Lower tread ${lt}`,
      "lower",
      [0, ly - p.treadThickness, zBack],
      [L, p.treadThickness, depth],
      [0, 300 + lt * 130, 620],
      COLORS.tread,
      dimKey(p.treadThickness, treadDepth, L),
    );
    addCut(
      "Lower flight",
      "Lower tread",
      p.treadThickness,
      treadDepth,
      L,
      "Softwood",
    );
  }

  /* ---- Upper treads ---- */
  for (let ti = 1; ti <= upperTreads; ti++) {
    const x0 = L + (ti - 1) * going - p.nosing;
    const yTop = landingHeight + ti * riser;
    box(
      `T-upper-${ti}`,
      `Upper tread ${ti + lowerTreads}`,
      "upper",
      [x0, yTop - p.treadThickness, 0],
      [treadDepth, p.treadThickness, p.width],
      [30, 480 + ti * 70, 90],
      COLORS.tread,
      dimKey(p.treadThickness, treadDepth, p.width),
    );
    addCut(
      "Upper flight",
      "Upper tread",
      p.treadThickness,
      treadDepth,
      p.width,
      "Softwood",
    );
  }

  /* ---- Risers (closed construction) ---- */
  if (p.showRisers) {
    // Floor → first lower tread: net rise may be full riser; brief notes R1 may be 16 cm net
    const r1h = riser - p.treadThickness;
    box(
      "R-lower-1",
      "Riser R1 (floor)",
      "lower",
      [0, 0, zFirst - p.riserThick],
      [L, r1h, p.riserThick],
      [70, 90, 260],
      COLORS.riser,
      dimKey(p.riserThick, r1h, L),
    );
    addCut("Lower flight", "Riser board", p.riserThick, riser, L, "Softwood");

    for (let rj = 2; rj <= lowerTreads; rj++) {
      const rz = zFirst - (rj - 1) * going;
      const y = (rj - 1) * riser - p.treadThickness;
      box(
        `R-lower-${rj}`,
        `Riser R${rj}`,
        "lower",
        [0, y, rz - p.riserThick],
        [L, riser, p.riserThick],
        [70, 90, 260],
        COLORS.riser,
        dimKey(p.riserThick, riser, L),
      );
      addCut("Lower flight", "Riser board", p.riserThick, riser, L, "Softwood");
    }

    // Step onto landing (R4) — board cut full landingStep; net face ≈ 16 cm above tread
    if (landingStep > 20) {
      box(
        "R-onto",
        "Riser onto landing",
        "lower",
        [0, lowerTreads * riser - p.treadThickness, Wd - p.riserThick],
        [L, landingStep, p.riserThick],
        [70, 120, -160],
        COLORS.riser,
        dimKey(p.riserThick, landingStep, L),
      );
      addCut(
        "Lower flight",
        "Step onto landing",
        p.riserThick,
        landingStep,
        L,
        "Softwood",
      );
    }

    // One riser under each upper tread; last tread top = totalRise (no extra riser into loft).
    for (let ri = 1; ri <= upperTreads; ri++) {
      const rx = L + (ri - 1) * going;
      const stepNo = lowerRisers + ri;
      box(
        `R-upper-${ri}`,
        `Riser R${stepNo}`,
        "upper",
        [rx, landingHeight + (ri - 1) * riser - (ri > 1 ? p.treadThickness : 0), 0],
        [p.riserThick, ri === 1 ? riser - p.treadThickness : riser, p.width],
        [160, 140 + ri * 24, 70],
        COLORS.riser,
        dimKey(p.riserThick, riser, p.width),
      );
      addCut(
        "Upper flight",
        "Upper riser board",
        p.riserThick,
        riser,
        p.width,
        "Softwood",
      );
    }
  }

  /* ---- Header at loft ---- */
  const headerBottom =
    landingHeight + upperTreads * riser - p.treadThickness - HEADER_LAP;
  const headerHeight = p.totalRise - headerBottom;
  box(
    "F-header",
    "Top header",
    "upper",
    [p.wallLength, headerBottom, 0],
    [HEADER_T, headerHeight, p.width],
    [400, 140, 0],
    COLORS.header,
    dimKey(HEADER_T, Math.round(headerHeight), p.width),
  );
  addCut(
    "Upper flight",
    "Top header",
    HEADER_T,
    Math.round(headerHeight),
    p.width,
    "C24 softwood",
  );

  /* ---- Balustrade open side (z = width) ---- */
  if (p.balustrade) {
    const zc = p.width - NEWEL / 2;
    const n1x = L - NEWEL / 2;
    const n2x = p.wallLength + HEADER_T + 10 + NEWEL / 2;

    const pitchY = (x: number) => {
      const xNose = L - p.nosing;
      const yNose = landingHeight + riser;
      return yNose + (x - xNose) * (riser / going);
    };
    const railTop = (x: number) => pitchY(x) + p.handrailHeight;
    const railCenter = (x: number) => railTop(x) - RAIL_H / 2;

    const treadTopAt = (x: number) => {
      const local = x - L;
      const idx = Math.min(
        upperTreads,
        Math.max(1, Math.ceil((local + p.nosing) / going)),
      );
      return landingHeight + idx * riser;
    };

    const n1h = railTop(n1x) + 50 - landingHeight;
    const n2h = Math.max(200, railTop(n2x) + 50 - p.totalRise);

    box(
      "N1",
      "Bottom newel",
      "balustrade",
      [n1x - NEWEL / 2, landingHeight, zc - NEWEL / 2],
      [NEWEL, n1h, NEWEL],
      [-120, 460, 340],
      COLORS.newel,
      dimKey(NEWEL, NEWEL, Math.round(n1h)),
    );
    addCut("Balustrade", "Bottom newel", NEWEL, NEWEL, n1h, "Softwood");

    box(
      "N2",
      "Top newel",
      "balustrade",
      [n2x - NEWEL / 2, p.totalRise, zc - NEWEL / 2],
      [NEWEL, n2h, NEWEL],
      [180, 460, 340],
      COLORS.newel,
      dimKey(NEWEL, NEWEL, Math.round(n2h)),
    );
    addCut("Balustrade", "Top newel", NEWEL, NEWEL, n2h, "Softwood");

    // Place balusters by tread: 2 / 1 / 1-per-2 / 1-per-3 steps
    const balXs: number[] = [];
    const stepEvery =
      p.balustersPerStep === "1/2" ? 2 : p.balustersPerStep === "1/3" ? 3 : 1;
    const perStep = p.balustersPerStep === "2" ? 2 : 1;
    for (let ti = 0; ti < upperTreads; ti += stepEvery) {
      for (let k = 1; k <= perStep; k++) {
        const frac = perStep === 1 ? 0.5 : k / (perStep + 1);
        balXs.push(L + ti * going + going * frac);
      }
    }
    // Keep clear of newels
    const balFiltered = balXs.filter(
      (x) => Math.abs(x - n1x) > NEWEL && Math.abs(x - n2x) > NEWEL,
    );

    balFiltered.forEach((bx, bi) => {
      const by = railCenter(bx) - RAIL_H / 2;
      const base = treadTopAt(bx);
      const blen = Math.max(20, by - base);
      box(
        `B-${bi}`,
        "Baluster",
        "balustrade",
        [bx - p.balusterSize / 2, base, zc - p.balusterSize / 2],
        [p.balusterSize, blen, p.balusterSize],
        [(bi - balFiltered.length * 0.5) * 42, 860 + (bi % 2) * 55, 740],
        COLORS.baluster,
        dimKey(p.balusterSize, p.balusterSize, Math.round(blen)),
        angleStr,
      );
      addCut(
        "Balustrade",
        "Baluster",
        p.balusterSize,
        p.balusterSize,
        blen,
        "Softwood",
        angleStr,
      );
    });

    const railFrom: Vec3 = [n1x, railCenter(n1x), zc];
    const railTo: Vec3 = [n2x, railCenter(n2x), zc];
    const railLen = hypot(railTo[0] - railFrom[0], railTo[1] - railFrom[1]);
    visuals.push({
      kind: "rail",
      id: "H1",
      name: "Handrail",
      group: "balustrade",
      from: railFrom,
      to: railTo,
      width: RAIL_W,
      height: RAIL_H,
      explode: [0, 1100, 820],
      color: COLORS.rail,
      cut: dimKey(RAIL_W, RAIL_H, railLen),
      angle: angleStr,
    });
    addCut("Balustrade", "Handrail", RAIL_W, RAIL_H, railLen, "Softwood", angleStr);
  }

  /* ---- Room context ---- */
  const wallH = p.totalRise + 400;
  box(
    "room-back",
    "Back wall (315 cm)",
    "room",
    [-20, 0, -40],
    [p.wallLength + 40, wallH, 40],
    [0, 0, -800],
    COLORS.wall,
    dimKey(40, wallH, p.wallLength),
  );
  box(
    "room-right",
    "Right / window wall",
    "room",
    [-40, 0, -40],
    [40, wallH, zFirst + 200],
    [-800, 0, 0],
    COLORS.wall,
    dimKey(40, wallH, zFirst + 200),
  );
  // Window ~68 cm above landing
  const winY = landingHeight + 680;
  box(
    "room-window",
    "Window opening",
    "room",
    [-42, winY, 200],
    [44, 1200, 900],
    [-820, 40, 40],
    COLORS.window,
    "—",
  );
  // Floor
  box(
    "room-floor",
    "Floor",
    "room",
    [-100, -20, -100],
    [p.wallLength + 400, 20, zFirst + 600],
    [0, -200, 0],
    "#d9d0c0",
    "—",
  );
  // Loft slab: finished top = totalRise (flush with last tread); underside = totalRise − floorThickness
  box(
    "room-loft",
    "Loft floor (2nd floor)",
    "room",
    [p.wallLength + HEADER_T, p.totalRise - p.floorThickness, -40],
    [800, p.floorThickness, p.width + 200],
    [500, 100, 0],
    "#cfc4b0",
    "—",
  );

  const cutList = groupCuts(cutPieces);

  return {
    ok: true,
    params: p,
    riser,
    going,
    pitchDeg,
    blondel,
    landingHeight,
    landingStep,
    upperRisers,
    upperTreads,
    upperRun,
    lowerRisers,
    lowerTreads,
    lowerRun: lowerTreads * going,
    treadDepth,
    upper,
    lower,
    visuals,
    cutList,
    warnings,
    readout: [
      { label: "Rise", value: `${fmtMm(riser)} mm` },
      { label: "Going", value: `${fmtMm(going)} mm` },
      { label: "Pitch", value: `${fmtMm(pitchDeg)}°` },
      { label: "Board", value: `${fmtMm(treadDepth)} mm` },
      { label: "Landing", value: `${fmtMm(landingHeight)} mm` },
      { label: "Waist", value: `${fmtMm(upper.throat)} mm` },
      {
        label: "Blondel",
        value: `${fmtMm(blondel)} mm`,
      },
    ],
  };
}

type StairModelWarnings = { level: "ok" | "warn" | "bad"; text: string }[];

export { COLORS };
