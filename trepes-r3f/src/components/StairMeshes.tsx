import { useMemo } from "react";
import * as THREE from "three";
import type {
  LayerVisibility,
  SelectedPart,
  StairModel,
  Visual,
  VisualExtrude,
  VisualRail,
  VisualBox,
} from "../lib/types";
import { WoodMaterial } from "./WoodMaterial";

const MM = 0.001;

function explodeOffset(v: Visual, amount: number): [number, number, number] {
  const t = amount / 100;
  return [v.explode[0] * t * MM, v.explode[1] * t * MM, v.explode[2] * t * MM];
}

function visibleFor(v: Visual, layers: LayerVisibility): boolean {
  switch (v.group) {
    case "landing":
      return layers.landing;
    case "lower":
    case "upper": {
      const n = v.name.toLowerCase();
      if (n.includes("stringer") || n.includes("header")) return layers.stringers;
      if (n.includes("riser") || n.includes("step onto")) return layers.risers;
      if (n.includes("tread")) return layers.treads;
      return true;
    }
    case "balustrade":
      return layers.balusters;
    case "room":
      return layers.room;
    default:
      return true;
  }
}

function shapeFromPoints(pts: [number, number][]) {
  const shape = new THREE.Shape();
  if (!pts.length) return shape;
  shape.moveTo(pts[0][0] * MM, pts[0][1] * MM);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0] * MM, pts[i][1] * MM);
  }
  shape.closePath();
  return shape;
}

function resolveQty(visual: Visual, qtyByName: Map<string, number>): number {
  const n = visual.name;
  const candidates = [
    n,
    n.replace(/ \d+$/, ""),
    n.startsWith("Upper tread") ? "Upper tread" : "",
    n.startsWith("Lower tread") ? "Lower tread" : "",
    n.startsWith("Riser") || n.includes("onto landing") ? "Riser board" : "",
    n === "Baluster" ? "Baluster" : "",
    n.includes("stringer") ? n : "",
  ].filter(Boolean);
  for (const c of candidates) {
    const q = qtyByName.get(c);
    if (q) return q;
  }
  return 1;
}

function BoxPart({
  visual,
  explode,
  selected,
  onSelect,
  qty,
}: {
  visual: VisualBox;
  explode: number;
  selected: boolean;
  onSelect: (p: SelectedPart) => void;
  qty: number;
}) {
  const off = explodeOffset(visual, explode);
  const [sx, sy, sz] = visual.size;
  if (sx < 1 || sy < 1 || sz < 1) return null;
  const cx = (visual.min[0] + sx / 2) * MM + off[0];
  const cy = (visual.min[1] + sy / 2) * MM + off[1];
  const cz = (visual.min[2] + sz / 2) * MM + off[2];
  const isRoom = visual.group === "room";
  const seed = visual.id.length + 2;

  return (
    <mesh
      position={[cx, cy, cz]}
      castShadow={!isRoom}
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        onSelect({
          id: visual.id,
          name: visual.name,
          cut: visual.cut,
          qty,
          angle: visual.angle,
          group: visual.group,
        });
      }}
    >
      <boxGeometry args={[sx * MM, sy * MM, sz * MM]} />
      {isRoom ? (
        <meshStandardMaterial
          color={selected ? "#f0c070" : visual.color}
          transparent={
            visual.name.includes("Window") || visual.name.toLowerCase().includes("wall")
          }
          opacity={
            visual.name.includes("Window")
              ? 0.35
              : visual.name.toLowerCase().includes("wall")
                ? 0.5
                : 1
          }
          roughness={0.9}
          emissive={selected ? "#8a5a20" : "#000000"}
          emissiveIntensity={selected ? 0.3 : 0}
        />
      ) : (
        <WoodMaterial color={visual.color} seed={seed} selected={selected} />
      )}
    </mesh>
  );
}

function ExtrudePart({
  visual,
  explode,
  selected,
  onSelect,
  qty,
}: {
  visual: VisualExtrude;
  explode: number;
  selected: boolean;
  onSelect: (p: SelectedPart) => void;
  qty: number;
}) {
  const off = explodeOffset(visual, explode);
  const geo = useMemo(() => {
    const shape = shapeFromPoints(visual.points);
    return new THREE.ExtrudeGeometry(shape, {
      depth: visual.thick * MM,
      bevelEnabled: false,
    });
  }, [visual.points, visual.thick]);

  const seed = visual.id.length + 5;
  const handle = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSelect({
      id: visual.id,
      name: visual.name,
      cut: visual.cut,
      qty,
      angle: visual.angle,
      group: visual.group,
    });
  };

  if (visual.plane === "xy") {
    return (
      <mesh
        geometry={geo}
        position={[off[0], off[1], visual.offset * MM + off[2]]}
        castShadow
        onClick={handle}
      >
        <WoodMaterial color={visual.color} seed={seed} selected={selected} />
      </mesh>
    );
  }

  return (
    <mesh
      geometry={geo}
      position={[visual.offset * MM + off[0], off[1], off[2]]}
      rotation={[0, -Math.PI / 2, 0]}
      castShadow
      onClick={handle}
    >
      <WoodMaterial color={visual.color} seed={seed + 3} selected={selected} />
    </mesh>
  );
}

function RailPart({
  visual,
  explode,
  selected,
  onSelect,
  qty,
}: {
  visual: VisualRail;
  explode: number;
  selected: boolean;
  onSelect: (p: SelectedPart) => void;
  qty: number;
}) {
  const off = explodeOffset(visual, explode);
  const [fx, fy, fz] = visual.from;
  const [tx, ty, tz] = visual.to;
  const dx = tx - fx;
  const dy = ty - fy;
  const dz = tz - fz;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const mid: [number, number, number] = [
    ((fx + tx) / 2) * MM + off[0],
    ((fy + ty) / 2) * MM + off[1],
    ((fz + tz) / 2) * MM + off[2],
  ];
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    if (len < 1) return q;
    q.setFromUnitVectors(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(dx, dy, dz).normalize(),
    );
    return q;
  }, [dx, dy, dz, len]);

  if (len < 1) return null;

  return (
    <mesh
      position={mid}
      quaternion={quat}
      castShadow
      onClick={(e) => {
        e.stopPropagation();
        onSelect({
          id: visual.id,
          name: visual.name,
          cut: visual.cut,
          qty,
          angle: visual.angle,
          group: visual.group,
        });
      }}
    >
      <boxGeometry args={[len * MM, visual.height * MM, visual.width * MM]} />
      <WoodMaterial color={visual.color} seed={9} selected={selected} />
    </mesh>
  );
}

export function StairMeshes({
  model,
  explode,
  layers,
  selectedId,
  onSelect,
}: {
  model: StairModel;
  explode: number;
  layers: LayerVisibility;
  selectedId: string | null;
  onSelect: (p: SelectedPart | null) => void;
}) {
  const qtyByName = useMemo(() => {
    const m = new Map<string, number>();
    for (const row of model.cutList) {
      m.set(row.name, (m.get(row.name) ?? 0) + row.qty);
    }
    return m;
  }, [model.cutList]);

  return (
    <group onClick={() => onSelect(null)}>
      {model.visuals.map((v) => {
        if (!visibleFor(v, layers)) return null;
        const qty = resolveQty(v, qtyByName);
        const selected = selectedId === v.id;
        if (v.kind === "box") {
          return (
            <BoxPart
              key={v.id}
              visual={v}
              explode={explode}
              selected={selected}
              onSelect={onSelect}
              qty={qty}
            />
          );
        }
        if (v.kind === "extrude") {
          return (
            <ExtrudePart
              key={v.id}
              visual={v}
              explode={explode}
              selected={selected}
              onSelect={onSelect}
              qty={qty}
            />
          );
        }
        return (
          <RailPart
            key={v.id}
            visual={v}
            explode={explode}
            selected={selected}
            onSelect={onSelect}
            qty={qty}
          />
        );
      })}
    </group>
  );
}
