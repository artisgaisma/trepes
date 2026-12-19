import { useMemo, useRef, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { Scene3D } from "./components/Scene3D";
import { PlanDrawing, ElevationDrawing } from "./components/Drawings";
import { PartsTable } from "./components/PartsTable";
import { PartsDiagrams } from "./components/PartsDiagrams";
import { computeStair } from "./lib/geometry";
import { downloadAllPagesPdf, exportBtnClass } from "./lib/export";
import { defaultLayers, defaultParams } from "./lib/params";
import type {
  LayerVisibility,
  SelectedPart,
  StairParams,
} from "./lib/types";

type Tab = "3d" | "plan" | "elevation" | "parts" | "dims";

export default function App() {
  const [params, setParams] = useState<StairParams>(() => defaultParams());
  const [layers, setLayers] = useState<LayerVisibility>(() => defaultLayers());
  const [explode, setExplode] = useState(0);
  const [tab, setTab] = useState<Tab>("3d");
  const [selected, setSelected] = useState<SelectedPart | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const planSvgRef = useRef<SVGSVGElement>(null);
  const elevSvgRef = useRef<SVGSVGElement>(null);
  const cutDiagramsRef = useRef<HTMLDivElement>(null);

  const result = useMemo(() => computeStair(params), [params]);

  const onParam = <K extends keyof StairParams>(
    key: K,
    value: StairParams[K],
  ) => {
    setParams((p) => ({ ...p, [key]: value }));
    setSelected(null);
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "3d", label: "3D" },
    { id: "plan", label: "Plan" },
    { id: "elevation", label: "Elevation" },
    { id: "parts", label: "Parts" },
    { id: "dims", label: "Cut List" },
  ];

  const exportAllPdf = async () => {
    if (!result.ok || pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadAllPagesPdf({
        model: result,
        planSvg: planSvgRef.current,
        elevationSvg: elevSvgRef.current,
        cutDiagramsRoot: cutDiagramsRef.current,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--line)] bg-[var(--panel)] px-4 py-2.5">
        <div>
          <h1 className="m-0 text-lg font-semibold tracking-tight">
            Loft stair · R3F
          </h1>
          <p className="m-0 text-xs text-[var(--muted)]">
            Parametric closed quarter-turn — React Three Fiber v2 (classic HTML
            pack untouched)
          </p>
        </div>
        {result.ok && (
          <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
            {result.readout.map((r) => (
              <span key={r.label}>
                <span className="text-[var(--ink)]">{r.label}</span> {r.value}
              </span>
            ))}
            <button
              type="button"
              className={exportBtnClass}
              disabled={pdfBusy}
              onClick={() => void exportAllPdf()}
              title="Plan + elevation + parts table + cut diagrams"
            >
              {pdfBusy ? "Building PDF…" : "Export all PDF"}
            </button>
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar
          params={params}
          layers={layers}
          explode={explode}
          onParam={onParam}
          onLayer={(key, value) =>
            setLayers((l) => ({ ...l, [key]: value }))
          }
          onExplode={setExplode}
          onReset={() => {
            setParams(defaultParams());
            setLayers(defaultLayers());
            setExplode(0);
            setSelected(null);
          }}
        />

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          {!result.ok ? (
            <p className="m-4 rounded border border-[var(--bad)] bg-[#fdf2f2] p-3 text-sm text-[var(--bad)]">
              {result.error}
            </p>
          ) : (
            <>
              {result.warnings.length > 0 && (
                <div className="flex flex-wrap gap-2 border-b border-[var(--line)] px-3 py-1.5 text-[11px]">
                  {result.warnings.map((w, i) => (
                    <span
                      key={i}
                      className={
                        w.level === "ok"
                          ? "text-[var(--ok)]"
                          : w.level === "bad"
                            ? "text-[var(--bad)]"
                            : "text-[var(--warn)]"
                      }
                    >
                      {w.text}
                    </span>
                  ))}
                </div>
              )}

              <nav className="flex gap-1 border-b border-[var(--line)] px-2 pt-2">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-selected={tab === t.id}
                    className={`rounded-t px-3 py-1.5 text-xs ${
                      tab === t.id
                        ? "border-2 border-[var(--accent)] bg-[var(--paper)] font-semibold text-[var(--ink)]"
                        : "border-2 border-transparent text-[var(--muted)] hover:border-[#d9cdb8] hover:text-[var(--ink)]"
                    }`}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </nav>

              <div className="relative min-h-0 flex-1">
                {tab === "3d" && (
                  <Scene3D
                    model={result}
                    explode={explode}
                    layers={layers}
                    selectedId={selected?.id ?? null}
                    onSelect={setSelected}
                  />
                )}

                {/* Keep exportable sheets mounted so SVG refs stay available */}
                <div
                  className={
                    tab === "plan" ? "h-full" : "pointer-events-none absolute inset-0 -z-10 opacity-0"
                  }
                  aria-hidden={tab !== "plan"}
                >
                  <PlanDrawing model={result} svgRef={planSvgRef} />
                </div>
                <div
                  className={
                    tab === "elevation"
                      ? "h-full"
                      : "pointer-events-none absolute inset-0 -z-10 opacity-0"
                  }
                  aria-hidden={tab !== "elevation"}
                >
                  <ElevationDrawing model={result} svgRef={elevSvgRef} />
                </div>
                <div
                  className={
                    tab === "dims"
                      ? "h-full"
                      : "pointer-events-none absolute inset-0 -z-10 opacity-0"
                  }
                  aria-hidden={tab !== "dims"}
                >
                  <PartsDiagrams model={result} rootRef={cutDiagramsRef} />
                </div>

                {tab === "parts" && <PartsTable model={result} />}

                {tab === "3d" && selected && (
                  <div className="absolute bottom-3 left-3 max-w-sm rounded-lg border border-[var(--line)] bg-[var(--panel)]/95 p-3 text-xs shadow-sm backdrop-blur">
                    <div className="font-semibold text-[var(--ink)]">
                      {selected.name}
                    </div>
                    <div className="mt-1 text-[var(--muted)]">
                      Group: {selected.group}
                    </div>
                    <div className="mt-0.5 font-mono">
                      Cut: {selected.cut}
                      {selected.qty > 1 ? ` · qty ${selected.qty}` : ""}
                    </div>
                    {selected.angle && (
                      <div className="mt-0.5">Angle: {selected.angle}</div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
