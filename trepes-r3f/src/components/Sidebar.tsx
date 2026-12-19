import type { ReactNode } from "react";
import type { LayerVisibility, StairParams } from "../lib/types";
import { defaultParams } from "../lib/params";

type Props = {
  params: StairParams;
  layers: LayerVisibility;
  explode: number;
  onParam: <K extends keyof StairParams>(key: K, value: StairParams[K]) => void;
  onLayer: (key: keyof LayerVisibility, value: boolean) => void;
  onExplode: (v: number) => void;
  onReset: () => void;
};

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="mb-2 block text-xs text-[var(--muted)]">
      <span className="mb-0.5 block">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  "rounded border border-[#d9cdb8] bg-white px-2 py-1 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]";

export function Sidebar({
  params,
  layers,
  explode,
  onParam,
  onLayer,
  onExplode,
  onReset,
}: Props) {
  const cm = (mm: number) => Math.round((mm / 10) * 10) / 10;
  const setCm = <K extends keyof StairParams>(key: K, cmVal: number) => {
    onParam(key, (cmVal * 10) as StairParams[K]);
  };

  return (
    <aside className="flex h-full min-h-0 w-[280px] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--panel)]">
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <fieldset className="mb-3 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--ink)]">
            Room, cm
          </legend>
          <Field label="Total rise (finished floor → floor)">
            <input
              className={inputCls}
              type="number"
              step={1}
              value={cm(params.totalRise)}
              onChange={(e) => setCm("totalRise", Number(e.target.value))}
            />
          </Field>
          <Field label="2nd floor thickness">
            <input
              className={inputCls}
              type="number"
              step={0.5}
              value={cm(params.floorThickness)}
              onChange={(e) => setCm("floorThickness", Number(e.target.value))}
            />
          </Field>
          <Field label="Along the wall">
            <input
              className={inputCls}
              type="number"
              step={1}
              value={cm(params.wallLength)}
              onChange={(e) => setCm("wallLength", Number(e.target.value))}
            />
          </Field>
          <Field label="Stair width">
            <input
              className={inputCls}
              type="number"
              step={0.5}
              value={cm(params.width)}
              onChange={(e) => setCm("width", Number(e.target.value))}
            />
          </Field>
          <Field label="Landing length">
            <input
              className={inputCls}
              type="number"
              step={0.5}
              value={cm(params.landingLength)}
              onChange={(e) => setCm("landingLength", Number(e.target.value))}
            />
          </Field>
          <Field label="Landing width">
            <input
              className={inputCls}
              type="number"
              step={0.5}
              value={cm(params.landingWidth)}
              onChange={(e) => setCm("landingWidth", Number(e.target.value))}
            />
          </Field>
          <Field label="Landing height">
            <input
              className={inputCls}
              type="number"
              step={0.1}
              value={cm(params.landingHeight)}
              onChange={(e) => setCm("landingHeight", Number(e.target.value))}
              disabled={!params.landingLock}
            />
          </Field>
          <label className="mb-2 flex items-center gap-2 text-xs text-[var(--ink)]">
            <input
              type="checkbox"
              checked={params.landingLock}
              onChange={(e) => onParam("landingLock", e.target.checked)}
            />
            Lock landing height
          </label>
        </fieldset>

        <fieldset className="mb-3 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide">
            Steps
          </legend>
          <Field label="Total risers">
            <input
              className={inputCls}
              type="number"
              value={params.totalRisers}
              onChange={(e) => onParam("totalRisers", Number(e.target.value))}
            />
          </Field>
          <Field label="Risers to landing">
            <input
              className={inputCls}
              type="number"
              value={params.risersToLanding}
              onChange={(e) => onParam("risersToLanding", Number(e.target.value))}
            />
          </Field>
          <Field label="Tread thickness, mm">
            <input
              className={inputCls}
              type="number"
              value={params.treadThickness}
              onChange={(e) => onParam("treadThickness", Number(e.target.value))}
            />
          </Field>
          <Field label="Nosing, mm">
            <input
              className={inputCls}
              type="number"
              value={params.nosing}
              onChange={(e) => onParam("nosing", Number(e.target.value))}
            />
          </Field>
          <label className="mb-2 flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={params.showRisers}
              onChange={(e) => onParam("showRisers", e.target.checked)}
            />
            Closed risers
          </label>
        </fieldset>

        <fieldset className="mb-3 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide">
            Stringers
          </legend>
          <Field label="Thickness, mm">
            <input
              className={inputCls}
              type="number"
              value={params.stringerThick}
              onChange={(e) => onParam("stringerThick", Number(e.target.value))}
            />
          </Field>
          <Field label="Board width, mm">
            <input
              className={inputCls}
              type="number"
              value={params.stringerWidth}
              onChange={(e) => onParam("stringerWidth", Number(e.target.value))}
            />
          </Field>
          <Field label="Count">
            <select
              className={inputCls}
              value={params.stringerCount}
              onChange={(e) =>
                onParam("stringerCount", Number(e.target.value) as 2 | 3)
              }
            >
              <option value={3}>3</option>
              <option value={2}>2</option>
            </select>
          </Field>
        </fieldset>

        <fieldset className="mb-3 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide">
            Balustrade
          </legend>
          <label className="mb-2 flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={params.balustrade}
              onChange={(e) => onParam("balustrade", e.target.checked)}
            />
            Upper flight rail
          </label>
          <Field label="Handrail height, mm">
            <input
              className={inputCls}
              type="number"
              value={params.handrailHeight}
              onChange={(e) => onParam("handrailHeight", Number(e.target.value))}
            />
          </Field>
          <Field label="Balusters per step">
            <select
              className={inputCls}
              value={params.balustersPerStep}
              onChange={(e) =>
                onParam(
                  "balustersPerStep",
                  e.target.value as StairParams["balustersPerStep"],
                )
              }
            >
              <option value="2">2 per step</option>
              <option value="1">1 per step</option>
              <option value="1/2">1 per 2 steps</option>
              <option value="1/3">1 per 3 steps</option>
            </select>
          </Field>
        </fieldset>

        <fieldset className="mb-3 border-0 p-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide">
            Layers
          </legend>
          {(
            [
              ["treads", "Treads"],
              ["risers", "Risers"],
              ["stringers", "Stringers"],
              ["balusters", "Balusters"],
              ["landing", "Landing"],
              ["room", "Room walls"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="mb-1.5 flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={(e) => onLayer(key, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </fieldset>

        <Field label={`Explode ${explode}%`}>
          <input
            type="range"
            min={0}
            max={100}
            value={explode}
            onChange={(e) => onExplode(Number(e.target.value))}
          />
        </Field>

        <button
          type="button"
          className="mt-2 w-full rounded border border-[#d9cdb8] bg-white px-2 py-1.5 text-xs hover:border-[var(--accent)]"
          onClick={onReset}
        >
          Reset to brief defaults
        </button>
        <p className="mt-2 text-[10px] leading-snug text-[var(--muted)]">
          Defaults: {cm(defaultParams().width)} cm wide ·{" "}
          {cm(defaultParams().totalRise)} cm rise ·{" "}
          {defaultParams().totalRisers} risers · closed construction.
        </p>
      </div>
    </aside>
  );
}
