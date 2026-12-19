/** Units: millimetres unless noted. */

export type Vec3 = [number, number, number];

export interface StairParams {
  totalRise: number;
  wallLength: number;
  width: number;
  landingLength: number;
  landingWidth: number;
  landingHeight: number;
  landingLock: boolean;
  totalRisers: number;
  risersToLanding: number;
  treadThickness: number;
  nosing: number;
  riserThick: number;
  stringerThick: number;
  stringerWidth: number;
  stringerCount: 2 | 3;
  balustrade: boolean;
  balusterSize: number;
  /** How many balusters relative to each upper tread: 2, 1, 1/2, or 1/3. */
  balustersPerStep: "2" | "1" | "1/2" | "1/3";
  handrailHeight: number;
  floorThickness: number;
  showRisers: boolean;
}

export interface LayerVisibility {
  treads: boolean;
  risers: boolean;
  stringers: boolean;
  balusters: boolean;
  room: boolean;
  landing: boolean;
}

export type PartGroup =
  | "landing"
  | "lower"
  | "upper"
  | "balustrade"
  | "room"
  | "other";

export interface VisualBox {
  kind: "box";
  id: string;
  name: string;
  group: PartGroup;
  min: Vec3;
  size: Vec3;
  explode: Vec3;
  color: string;
  cut: string;
  qtyHint?: number;
  angle?: string;
}

export interface VisualExtrude {
  kind: "extrude";
  id: string;
  name: string;
  group: PartGroup;
  plane: "xy" | "zy";
  points: [number, number][];
  offset: number;
  thick: number;
  explode: Vec3;
  color: string;
  cut: string;
  angle?: string;
}

export interface VisualRail {
  kind: "rail";
  id: string;
  name: string;
  group: PartGroup;
  from: Vec3;
  to: Vec3;
  width: number;
  height: number;
  explode: Vec3;
  color: string;
  cut: string;
  angle?: string;
}

export type Visual = VisualBox | VisualExtrude | VisualRail;

export interface CutRow {
  id: string;
  group: string;
  name: string;
  qty: number;
  thickness: number;
  width: number;
  length: number;
  cut: string;
  angle?: string;
  material: string;
}

export interface FlightGeom {
  name: string;
  pts: [number, number][];
  throat: number;
  pitchDeg: number;
  stockLen: number;
  runTop: number;
  y0: number;
  y1: number;
  g: number;
  r: number;
  nTread: number;
  nRiser: number;
}

export interface StairModel {
  ok: true;
  params: StairParams;
  riser: number;
  going: number;
  pitchDeg: number;
  blondel: number;
  landingHeight: number;
  landingStep: number;
  upperRisers: number;
  upperTreads: number;
  upperRun: number;
  lowerRisers: number;
  lowerTreads: number;
  lowerRun: number;
  treadDepth: number;
  upper: FlightGeom;
  lower: FlightGeom;
  visuals: Visual[];
  cutList: CutRow[];
  warnings: { level: "ok" | "warn" | "bad"; text: string }[];
  readout: { label: string; value: string }[];
}

export interface StairError {
  ok: false;
  error: string;
}

export type StairResult = StairModel | StairError;

export interface SelectedPart {
  id: string;
  name: string;
  cut: string;
  qty: number;
  angle?: string;
  group: string;
}
