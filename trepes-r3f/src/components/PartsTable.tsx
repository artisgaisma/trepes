import type { StairModel } from "../lib/types";
import {
  cutListToCsv,
  cutListToJson,
  downloadCutListPdf,
  downloadText,
  exportBtnClass,
} from "../lib/export";
import { fmtMm } from "../lib/params";

export function PartsTable({ model }: { model: StairModel }) {
  const groups = [...new Set(model.cutList.map((r) => r.group))];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-3 py-2">
        <span className="text-sm font-semibold">Parts</span>
        <span className="text-xs text-[var(--muted)]">
          {model.cutList.reduce((s, r) => s + r.qty, 0)} pieces ·{" "}
          {model.cutList.length} lines
        </span>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className={exportBtnClass}
            onClick={() =>
              downloadText(
                "loft-stair-cutlist.csv",
                cutListToCsv(model.cutList),
                "text/csv;charset=utf-8",
              )
            }
          >
            Export CSV
          </button>
          <button
            type="button"
            className={exportBtnClass}
            onClick={() =>
              downloadText(
                "loft-stair-cutlist.json",
                cutListToJson(model),
                "application/json",
              )
            }
          >
            Export JSON
          </button>
          <button
            type="button"
            className={exportBtnClass}
            onClick={() => downloadCutListPdf(model)}
          >
            PDF
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {groups.map((g) => (
          <div key={g} className="mb-5">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
              {g}
            </h3>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] text-[var(--muted)]">
                  <th className="py-1 pr-2 font-medium">ID</th>
                  <th className="py-1 pr-2 font-medium">Name</th>
                  <th className="py-1 pr-2 font-medium">Qty</th>
                  <th className="py-1 pr-2 font-medium">Cut (T×W×L mm)</th>
                  <th className="py-1 pr-2 font-medium">Angle</th>
                  <th className="py-1 font-medium">Material</th>
                </tr>
              </thead>
              <tbody>
                {model.cutList
                  .filter((r) => r.group === g)
                  .map((r) => (
                    <tr
                      key={r.id + r.name + r.cut}
                      className="border-b border-[var(--line)]/60"
                    >
                      <td className="py-1.5 pr-2 font-mono text-[10px]">
                        {r.id}
                      </td>
                      <td className="py-1.5 pr-2">{r.name}</td>
                      <td className="py-1.5 pr-2">{r.qty}</td>
                      <td className="py-1.5 pr-2 font-mono">{r.cut}</td>
                      <td className="py-1.5 pr-2">{r.angle ?? "—"}</td>
                      <td className="py-1.5">{r.material}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
        <p className="mt-2 text-[10px] text-[var(--muted)]">
          Derived: rise {fmtMm(model.riser)} · going {fmtMm(model.going)} · board{" "}
          {fmtMm(model.treadDepth)} · pitch {fmtMm(model.pitchDeg)}° · waist{" "}
          {fmtMm(model.upper.throat)} mm
        </p>
      </div>
    </div>
  );
}
