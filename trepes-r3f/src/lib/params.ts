import type { LayerVisibility, StairParams } from "./types";

/** Defaults match the product brief (stored as mm; UI shows cm). */
export function defaultParams(): StairParams {
  return {
    totalRise: 2800,
    wallLength: 3150,
    width: 950,
    landingLength: 950,
    landingWidth: 950,
    landingHeight: 600,
    landingLock: true,
    totalRisers: 14,
    risersToLanding: 3,
    treadThickness: 40,
    nosing: 25,
    riserThick: 20,
    stringerThick: 50,
    stringerWidth: 250,
    stringerCount: 3,
    balustrade: true,
    balusterSize: 35,
    balustersPerStep: "1",
    handrailHeight: 900,
    floorThickness: 200,
    showRisers: true,
  };
}

export function defaultLayers(): LayerVisibility {
  return {
    treads: true,
    risers: true,
    stringers: true,
    balusters: true,
    room: true,
    landing: true,
  };
}

function num(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function sanitize(raw: Partial<StairParams>): StairParams {
  const d = defaultParams();
  return {
    totalRise: clamp(num(raw.totalRise, d.totalRise), 1800, 4500),
    wallLength: clamp(num(raw.wallLength, d.wallLength), 1500, 8000),
    width: clamp(num(raw.width, d.width), 600, 1600),
    landingLength: clamp(num(raw.landingLength, d.landingLength), 500, 2500),
    landingWidth: clamp(num(raw.landingWidth, d.landingWidth), 500, 2500),
    landingHeight: clamp(num(raw.landingHeight, d.landingHeight), 200, 2400),
    landingLock: raw.landingLock !== false,
    totalRisers: Math.round(clamp(num(raw.totalRisers, d.totalRisers), 6, 22)),
    risersToLanding: Math.round(
      clamp(num(raw.risersToLanding, d.risersToLanding), 2, 10),
    ),
    treadThickness: clamp(num(raw.treadThickness, d.treadThickness), 20, 70),
    nosing: clamp(num(raw.nosing, d.nosing), 0, 60),
    riserThick: clamp(num(raw.riserThick, d.riserThick), 12, 30),
    stringerThick: clamp(num(raw.stringerThick, d.stringerThick), 30, 90),
    stringerWidth: clamp(num(raw.stringerWidth, d.stringerWidth), 150, 450),
    stringerCount: num(raw.stringerCount, 3) >= 3 ? 3 : 2,
    balustrade: raw.balustrade !== false,
    balusterSize: clamp(num(raw.balusterSize, d.balusterSize), 20, 70),
    balustersPerStep: (["2", "1", "1/2", "1/3"] as const).includes(
      raw.balustersPerStep as "2" | "1" | "1/2" | "1/3",
    )
      ? (raw.balustersPerStep as "2" | "1" | "1/2" | "1/3")
      : d.balustersPerStep,
    handrailHeight: clamp(num(raw.handrailHeight, d.handrailHeight), 750, 1200),
    floorThickness: clamp(num(raw.floorThickness, d.floorThickness), 80, 450),
    showRisers: raw.showRisers !== false,
  };
}

export function cm(mm: number): number {
  return Math.round((mm / 10) * 10) / 10;
}

export function fmtMm(v: number): string {
  if (!Number.isFinite(v)) return "–";
  const r = Math.round(v * 10) / 10;
  if (Math.abs(r - Math.round(r)) < 0.05) return String(Math.round(r));
  return r.toFixed(1);
}

export function fmtCm(mm: number): string {
  return fmtMm(mm / 10);
}

export function dimKey(t: number, w: number, len: number): string {
  return `${Math.round(t)}×${Math.round(w)}×${Math.round(len)}`;
}
