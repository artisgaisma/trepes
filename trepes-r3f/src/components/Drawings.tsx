import { useMemo, useRef, type RefObject } from "react";
import type { StairModel } from "../lib/types";
import { fmtCm, fmtMm } from "../lib/params";
import { downloadSvg, downloadSvgAsPdf, exportBtnClass } from "../lib/export";

function DimH({
  x1,
  x2,
  y,
  label,
}: {
  x1: number;
  x2: number;
  y: number;
  label: string;
}) {
  const mid = (x1 + x2) / 2;
  return (
    <g stroke="#241c16" fill="#241c16" strokeWidth={0.8}>
      <line x1={x1} y1={y} x2={x2} y2={y} />
      <line x1={x1} y1={y - 4} x2={x1} y2={y + 4} />
      <line x1={x2} y1={y - 4} x2={x2} y2={y + 4} />
      <text
        x={mid}
        y={y - 6}
        textAnchor="middle"
        fontSize={11}
        stroke="none"
      >
        {label}
      </text>
    </g>
  );
}

function DimV({
  x,
  y1,
  y2,
  label,
}: {
  x: number;
  y1: number;
  y2: number;
  label: string;
}) {
  const mid = (y1 + y2) / 2;
  return (
    <g stroke="#241c16" fill="#241c16" strokeWidth={0.8}>
      <line x1={x} y1={y1} x2={x} y2={y2} />
      <line x1={x - 4} y1={y1} x2={x + 4} y2={y1} />
      <line x1={x - 4} y1={y2} x2={x + 4} y2={y2} />
      <text
        x={x - 8}
        y={mid}
        textAnchor="end"
        dominantBaseline="middle"
        fontSize={11}
        stroke="none"
      >
        {label}
      </text>
    </g>
  );
}

export function PlanDrawing({
  model,
  svgRef,
}: {
  model: StairModel;
  svgRef?: RefObject<SVGSVGElement | null>;
}) {
  const localRef = useRef<SVGSVGElement>(null);
  const ref = svgRef ?? localRef;
  const p = model.params;
  const scale = 0.18;
  const pad = 60;
  const L = p.landingLength * scale;
  const W = p.landingWidth * scale;
  const upperRun = model.upperRun * scale;
  const lowerRun = model.lowerRun * scale;
  const width = p.width * scale;
  const vbW = pad * 2 + L + upperRun + 80;
  const vbH = pad * 2 + Math.max(W + lowerRun, width) + 80;

  const steps = useMemo(() => {
    const out: { n: number; x: number; y: number; label: string }[] = [];
    // Lower flight steps in plan (along -Z from end)
    for (let i = 1; i <= model.lowerTreads; i++) {
      out.push({
        n: i,
        x: pad + L / 2,
        y: pad + W + (model.lowerTreads - i + 0.5) * (lowerRun / model.lowerTreads),
        label: String(i),
      });
    }
    // Landing = step onto (riser count lowerRisers)
    out.push({
      n: model.lowerRisers,
      x: pad + L / 2,
      y: pad + W / 2,
      label: String(model.lowerRisers),
    });
    for (let i = 1; i <= model.upperTreads; i++) {
      out.push({
        n: model.lowerRisers + i,
        x: pad + L + (i - 0.5) * (upperRun / model.upperTreads),
        y: pad + width / 2,
        label: String(model.lowerRisers + i),
      });
    }
    return out;
  }, [model, L, W, lowerRun, upperRun, width, pad]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-3 py-2">
        <span className="text-sm font-semibold">Plan</span>
        <span className="text-xs text-[var(--muted)]">
          Origin: inner corner · X along upper flight · Z into room
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className={exportBtnClass}
            onClick={() => downloadSvg("loft-stair-plan.svg", ref.current)}
          >
            Save SVG
          </button>
          <button
            type="button"
            className={exportBtnClass}
            onClick={() =>
              void downloadSvgAsPdf(
                ref.current,
                "loft-stair-plan.pdf",
                "Loft stair — Plan",
                `Wall ${fmtCm(p.wallLength)} cm · width ${fmtCm(p.width)} cm`,
              )
            }
          >
            PDF
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <svg
          ref={ref}
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="mx-auto max-h-full w-full max-w-4xl bg-[#fffdf8]"
        >
          <rect width={vbW} height={vbH} fill="#fffdf8" />
          {/* Landing */}
          <rect
            x={pad}
            y={pad}
            width={L}
            height={W}
            fill="#f0e6d4"
            stroke="#241c16"
            strokeWidth={1.5}
          />
          {/* Upper flight */}
          <rect
            x={pad + L}
            y={pad}
            width={upperRun}
            height={width}
            fill="#e8d7bc"
            stroke="#241c16"
            strokeWidth={1.5}
          />
          {/* Lower flight */}
          <rect
            x={pad}
            y={pad + W}
            width={L}
            height={lowerRun}
            fill="#e8d7bc"
            stroke="#241c16"
            strokeWidth={1.5}
          />
          {/* Tread lines upper */}
          {Array.from({ length: model.upperTreads - 1 }, (_, i) => (
            <line
              key={`u${i}`}
              x1={pad + L + ((i + 1) * upperRun) / model.upperTreads}
              y1={pad}
              x2={pad + L + ((i + 1) * upperRun) / model.upperTreads}
              y2={pad + width}
              stroke="#8d6b4a"
              strokeWidth={0.8}
            />
          ))}
          {Array.from({ length: model.lowerTreads - 1 }, (_, i) => (
            <line
              key={`l${i}`}
              x1={pad}
              y1={pad + W + ((i + 1) * lowerRun) / model.lowerTreads}
              x2={pad + L}
              y2={pad + W + ((i + 1) * lowerRun) / model.lowerTreads}
              stroke="#8d6b4a"
              strokeWidth={0.8}
            />
          ))}
          {steps.map((s) => (
            <g key={s.n}>
              <circle cx={s.x} cy={s.y} r={10} fill="#fffdf8" stroke="#9a3412" />
              <text
                x={s.x}
                y={s.y + 4}
                textAnchor="middle"
                fontSize={11}
                fill="#9a3412"
                fontWeight={600}
              >
                {s.label}
              </text>
            </g>
          ))}
          <DimH
            x1={pad}
            x2={pad + L}
            y={pad - 18}
            label={`${fmtCm(p.landingLength)} cm`}
          />
          <DimH
            x1={pad + L}
            x2={pad + L + upperRun}
            y={pad - 18}
            label={`${fmtCm(model.upperRun)} cm`}
          />
          <DimH
            x1={pad}
            x2={pad + L + upperRun}
            y={pad - 40}
            label={`Wall ${fmtCm(p.wallLength)} cm`}
          />
          <DimV
            x={pad - 18}
            y1={pad}
            y2={pad + W}
            label={`${fmtCm(p.landingWidth)} cm`}
          />
          <DimV
            x={pad + L + upperRun + 24}
            y1={pad}
            y2={pad + width}
            label={`W ${fmtCm(p.width)} cm`}
          />
          <text x={pad} y={vbH - 16} fontSize={11} fill="#6b6258">
            Steps 1–{p.totalRisers} · Pitch {fmtMm(model.pitchDeg)}° · Going{" "}
            {fmtCm(model.going)} cm
          </text>
        </svg>
      </div>
    </div>
  );
}

export function ElevationDrawing({
  model,
  svgRef,
}: {
  model: StairModel;
  svgRef?: RefObject<SVGSVGElement | null>;
}) {
  const localRef = useRef<SVGSVGElement>(null);
  const ref = svgRef ?? localRef;
  const p = model.params;
  const scale = 0.16;
  const pad = 70;
  const L = p.landingLength * scale;
  const upperRun = model.upperRun * scale;
  const rise = p.totalRise * scale;
  const floorT = p.floorThickness * scale;
  const landH = model.landingHeight * scale;
  const g = model.going * scale;
  const r = model.riser * scale;
  const loftX0 = pad + L + upperRun;
  const loftW = 48;
  // Right column: floor labels + separate notch detail (no overlap with slab)
  const detailX = loftX0 + loftW + 100;
  const detailY = pad + 8;
  const vbW = detailX + 170;
  const vbH = pad * 2 + rise + 100;

  const yFlip = (y: number) => pad + rise - y;

  // Stair profile polyline (upper + landing face)
  const profile: string = useMemo(() => {
    const pts: [number, number][] = [];
    // Lower flight simplified as vertical rise to landing at x=pad (side view along upper wall)
    pts.push([pad, yFlip(0)]);
    pts.push([pad, yFlip(landH)]);
    // Landing top
    pts.push([pad + L, yFlip(landH)]);
    // Upper sawtooth — last tread top lands on loft / totalRise
    for (let i = 0; i < model.upperTreads; i++) {
      const x0 = pad + L + i * g;
      const y0 = landH + i * r;
      pts.push([x0, yFlip(y0)]);
      pts.push([x0, yFlip(y0 + r)]);
      pts.push([x0 + g, yFlip(y0 + r)]);
    }
    return pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  }, [model, L, g, r, landH, pad]);

  const ng = 28;
  const nr = 26;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-3 py-2">
        <span className="text-sm font-semibold">Elevation</span>
        <span className="text-xs text-[var(--muted)]">
          Long-wall section · pitch {fmtMm(model.pitchDeg)}°
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className={exportBtnClass}
            onClick={() => downloadSvg("loft-stair-elevation.svg", ref.current)}
          >
            Save SVG
          </button>
          <button
            type="button"
            className={exportBtnClass}
            onClick={() =>
              void downloadSvgAsPdf(
                ref.current,
                "loft-stair-elevation.pdf",
                "Loft stair — Elevation",
                `Rise ${fmtCm(p.totalRise)} cm · pitch ${fmtMm(model.pitchDeg)}° · floor ${fmtCm(p.floorThickness)} cm`,
              )
            }
          >
            PDF
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <svg
          ref={ref}
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="mx-auto max-h-full w-full max-w-5xl bg-[#fffdf8]"
        >
          <rect width={vbW} height={vbH} fill="#fffdf8" />
          {/* Ground floor */}
          <line
            x1={pad - 20}
            y1={yFlip(0)}
            x2={loftX0 + 20}
            y2={yFlip(0)}
            stroke="#8d6b4a"
            strokeWidth={1.2}
          />
          {/* 2nd floor slab: top = finished floor = last tread; bottom = underside */}
          <rect
            x={loftX0}
            y={yFlip(rise)}
            width={loftW}
            height={floorT}
            fill="#cfc4b0"
            stroke="#241c16"
            strokeWidth={1.2}
          />
          <line
            x1={loftX0}
            y1={yFlip(rise)}
            x2={loftX0 + loftW}
            y2={yFlip(rise)}
            stroke="#9a3412"
            strokeWidth={1.6}
          />
          <DimV
            x={loftX0 - 10}
            y1={yFlip(rise)}
            y2={yFlip(rise - floorT)}
            label={`${fmtCm(p.floorThickness)}`}
          />
          <text
            x={loftX0 + loftW + 6}
            y={yFlip(rise) + 4}
            fontSize={10}
            fill="#9a3412"
            fontWeight={600}
          >
            2nd floor top
          </text>
          <text
            x={loftX0 + loftW + 6}
            y={yFlip(rise) + 15}
            fontSize={9}
            fill="#9a3412"
          >
            (= last tread)
          </text>
          <text
            x={loftX0 + loftW + 6}
            y={yFlip(rise - floorT) + 4}
            fontSize={10}
            fill="#6b6258"
          >
            underside
          </text>
          {/* Landing block */}
          <rect
            x={pad}
            y={yFlip(landH)}
            width={L}
            height={landH}
            fill="#f0e6d4"
            stroke="#241c16"
            strokeWidth={1.2}
          />
          <path
            d={profile}
            fill="none"
            stroke="#241c16"
            strokeWidth={1.8}
          />
          {/* Pitch annotation */}
          <text
            x={pad + L + upperRun * 0.45}
            y={yFlip(landH + rise * 0.22)}
            fontSize={12}
            fill="#9a3412"
            fontWeight={600}
          >
            {fmtMm(model.pitchDeg)}°
          </text>
          <DimH
            x1={pad}
            x2={pad + L}
            y={yFlip(0) + 28}
            label={`${fmtCm(p.landingLength)} cm`}
          />
          <DimH
            x1={pad + L}
            x2={pad + L + upperRun}
            y={yFlip(0) + 28}
            label={`${fmtCm(model.upperRun)} cm`}
          />
          <DimV
            x={pad - 28}
            y1={yFlip(0)}
            y2={yFlip(landH)}
            label={`${fmtCm(model.landingHeight)} cm`}
          />
          <DimV
            x={pad - 52}
            y1={yFlip(0)}
            y2={yFlip(rise)}
            label={`${fmtCm(p.totalRise)} cm to top`}
          />
          {/* Step numbers — sit inside tread, clear of loft labels */}
          {Array.from({ length: model.upperTreads }, (_, i) => {
            const n = model.lowerRisers + i + 1;
            const x = pad + L + i * g + g * 0.5;
            const y = yFlip(landH + (i + 1) * r) + 11;
            return (
              <text
                key={n}
                x={x}
                y={y}
                textAnchor="middle"
                fontSize={9}
                fill="#9a3412"
              >
                {n}
              </text>
            );
          })}
          {/* Notch detail — own column, clear of floor slab & dims */}
          <g transform={`translate(${detailX}, ${detailY})`}>
            <text x={0} y={14} fontSize={11} fontWeight={600} fill="#241c16">
              Stringer notch
            </text>
            <polyline
              points={`8,${40 + nr} 8,40 ${8 + ng},40 ${8 + ng},${40 - nr} ${8 + ng * 2},${40 - nr}`}
              fill="none"
              stroke="#a67c52"
              strokeWidth={2.2}
            />
            <DimH
              x1={8}
              x2={8 + ng}
              y={40 + nr + 18}
              label={`going ${fmtMm(model.going)}`}
            />
            <DimV
              x={8 + ng + 22}
              y1={40 - nr}
              y2={40}
              label={`rise ${fmtMm(model.riser)}`}
            />
            <text x={0} y={40 + nr + 42} fontSize={10} fill="#6b6258">
              going {fmtMm(model.going)} × rise {fmtMm(model.riser)}
            </text>
            <text x={0} y={40 + nr + 56} fontSize={9} fill="#6b6258">
              bottom cut ≈ 16 cm
            </text>
            <text x={0} y={40 + nr + 68} fontSize={9} fill="#6b6258">
              (R1 / onto landing)
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
