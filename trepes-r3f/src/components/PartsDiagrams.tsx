import type { ReactNode, RefObject } from "react";
import type { CutRow, StairModel } from "../lib/types";
import { fmtMm } from "../lib/params";
import { downloadCutDiagramsPdf, exportBtnClass } from "../lib/export";

function DimH({
  x1,
  x2,
  y,
  label,
  side = -1,
}: {
  x1: number;
  x2: number;
  y: number;
  label: string;
  side?: -1 | 1;
}) {
  const a = Math.min(x1, x2);
  const b = Math.max(x1, x2);
  const mid = (a + b) / 2;
  const ty = side < 0 ? y - 6 : y + 13;
  return (
    <g stroke="#241c16" fill="#241c16" strokeWidth={0.7}>
      <line x1={a} y1={y} x2={b} y2={y} />
      <line x1={a} y1={y - 3.5} x2={a} y2={y + 3.5} />
      <line x1={b} y1={y - 3.5} x2={b} y2={y + 3.5} />
      <text x={mid} y={ty} textAnchor="middle" fontSize={10} stroke="none">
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
  side = -1,
}: {
  x: number;
  y1: number;
  y2: number;
  label: string;
  side?: -1 | 1;
}) {
  const a = Math.min(y1, y2);
  const b = Math.max(y1, y2);
  const mid = (a + b) / 2;
  const tx = side < 0 ? x - 7 : x + 7;
  return (
    <g stroke="#241c16" fill="#241c16" strokeWidth={0.7}>
      <line x1={x} y1={a} x2={x} y2={b} />
      <line x1={x - 3.5} y1={a} x2={x + 3.5} y2={a} />
      <line x1={x - 3.5} y1={b} x2={x + 3.5} y2={b} />
      <text
        x={tx}
        y={mid}
        textAnchor={side < 0 ? "end" : "start"}
        dominantBaseline="middle"
        fontSize={10}
        stroke="none"
      >
        {label}
      </text>
    </g>
  );
}

function ViewLabel({ x, y, children }: { x: number; y: number; children: string }) {
  return (
    <text x={x} y={y} fontSize={9} fill="#6b6258" fontWeight={600}>
      {children}
    </text>
  );
}

function Card({
  title,
  qty,
  cut,
  where,
  children,
}: {
  title: string;
  qty?: number;
  cut?: string;
  where: string;
  children: ReactNode;
}) {
  return (
    <article className="flex flex-col break-inside-avoid rounded-lg border border-[var(--line)] bg-[var(--panel)]">
      <header className="border-b border-[var(--line)] px-3 py-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 className="m-0 text-sm font-semibold text-[var(--ink)]">{title}</h3>
          {qty != null && (
            <span className="text-[11px] text-[var(--muted)]">×{qty}</span>
          )}
          {cut && (
            <span className="font-mono text-[10px] text-[var(--accent)]">
              {cut}
            </span>
          )}
        </div>
        <p className="m-0 mt-0.5 text-[11px] text-[var(--muted)]">{where}</p>
      </header>
      <div className="bg-[#fffdf8] p-3">{children}</div>
    </article>
  );
}

function findCut(model: StairModel, name: string): CutRow | undefined {
  return model.cutList.find((r) => r.name === name);
}

function qtyOf(model: StairModel, name: string): number {
  return model.cutList
    .filter((r) => r.name === name)
    .reduce((s, r) => s + r.qty, 0);
}

function cutKey(r: CutRow | undefined): string {
  if (!r) return "";
  return `${Math.round(r.thickness)}×${Math.round(r.width)}×${Math.round(r.length)}`;
}

function sameDims(a?: CutRow, b?: CutRow): boolean {
  return !!a && !!b && cutKey(a) === cutKey(b);
}

/** Cut-list part diagrams: 2 views when enough; 3 only if a dim cannot fit in 2. */
export function PartsDiagrams({
  model,
  rootRef,
}: {
  model: StairModel;
  rootRef?: RefObject<HTMLDivElement | null>;
}) {
  const p = model.params;
  const g = model.going;
  const r = model.riser;
  const t = p.treadThickness;
  const nose = p.nosing;
  const board = model.treadDepth;
  const rt = p.riserThick;
  const sw = p.stringerWidth;
  const st = p.stringerThick;
  const throat = model.upper.throat;

  const upperTread = findCut(model, "Upper tread");
  const lowerTread = findCut(model, "Lower tread");
  const upperRiser = findCut(model, "Upper riser board");
  const lowerRiser = findCut(model, "Riser board");
  const ontoLanding = findCut(model, "Step onto landing");
  const upperStringer = findCut(model, "Upper stringer");
  const lowerStringer = findCut(model, "Lower stringer");
  const landingTop = findCut(model, "Finished landing top");
  const header = findCut(model, "Top header");
  const newelBot = findCut(model, "Bottom newel");
  const newelTop = findCut(model, "Top newel");
  const handrail = findCut(model, "Handrail");
  const balusterQty = qtyOf(model, "Baluster");

  const treadsSame = sameDims(upperTread, lowerTread);
  const risersSame = sameDims(upperRiser, lowerRiser);
  const stringersSame = sameDims(upperStringer, lowerStringer);
  const newelsSame = sameDims(newelBot, newelTop);
  const ontoMatchesRiser =
    !!ontoLanding &&
    (sameDims(ontoLanding, upperRiser) || sameDims(ontoLanding, lowerRiser));

  const treadQty = (upperTread?.qty ?? 0) + (lowerTread?.qty ?? 0);
  const riserQty =
    (upperRiser?.qty ?? 0) +
    (lowerRiser?.qty ?? 0) +
    (ontoMatchesRiser ? (ontoLanding?.qty ?? 0) : 0);

  const stockLen = upperStringer?.length ?? model.upper.stockLen;
  const lowerStock = lowerStringer?.length ?? model.lower.stockLen;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--paper)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] bg-[var(--panel)] px-3 py-2">
        <span className="text-sm font-semibold">Cut List</span>
        <span className="text-xs text-[var(--muted)]">
          2 views when enough · 3 only if a dimension needs it
        </span>
        <button
          type="button"
          className={`ml-auto ${exportBtnClass}`}
          onClick={() =>
            void downloadCutDiagramsPdf(
              rootRef?.current ??
                (document.getElementById("cut-list-diagrams") as HTMLElement),
              model,
            )
          }
        >
          PDF
        </button>
      </div>

      <div
        id="cut-list-diagrams"
        ref={rootRef}
        className="min-h-0 flex-1 overflow-auto p-3"
      >
        <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {/* Locator — overview only */}
          <Card
            title="Where parts sit"
            where="Upper flight along the long wall · landing turn · lower flight into the room"
          >
            <svg viewBox="0 0 320 180" className="h-auto w-full">
              <rect width={320} height={180} fill="#fffdf8" />
              <rect x={40} y={30} width={90} height={70} fill="#f0e6d4" stroke="#241c16" strokeWidth={1.2} />
              <text x={85} y={68} textAnchor="middle" fontSize={11} fill="#6b6258">Landing</text>
              <rect x={130} y={30} width={140} height={50} fill="#e8d7bc" stroke="#241c16" strokeWidth={1.2} />
              <text x={200} y={58} textAnchor="middle" fontSize={11} fill="#9a3412" fontWeight={600}>Upper</text>
              <rect x={40} y={100} width={90} height={55} fill="#e8d7bc" stroke="#241c16" strokeWidth={1.2} />
              <text x={85} y={132} textAnchor="middle" fontSize={11} fill="#9a3412" fontWeight={600}>Lower</text>
              <text x={278} y={48} fontSize={10} fill="#6b6258">loft →</text>
            </svg>
          </Card>

          {/* TREAD — 2 views: side + plan/length */}
          <Card
            title={treadsSame ? "Tread" : "Upper tread"}
            qty={treadsSame ? treadQty : upperTread?.qty}
            cut={upperTread?.cut ?? lowerTread?.cut}
            where={
              treadsSame
                ? `Same board: upper ×${upperTread?.qty ?? 0} + lower ×${lowerTread?.qty ?? 0}. Depth = going + nosing.`
                : `Walking board. Depth = going + nosing (${fmtMm(board)} mm).`
            }
          >
            <svg viewBox="0 0 340 240" className="h-auto w-full">
              <rect width={340} height={240} fill="#fffdf8" />
              <ViewLabel x={16} y={16}>1 · Side</ViewLabel>
              <rect x={40} y={55} width={180} height={32} fill="#c4a574" stroke="#241c16" strokeWidth={1.2} />
              <line
                x1={40 + 180 * (nose / board)}
                y1={53}
                x2={40 + 180 * (nose / board)}
                y2={89}
                stroke="#9a3412"
                strokeWidth={0.9}
                strokeDasharray="3 2"
              />
              <DimH x1={40} x2={40 + 180 * (nose / board)} y={40} label={`nose ${fmtMm(nose)}`} />
              <DimH x1={40 + 180 * (nose / board)} x2={220} y={40} label={`going ${fmtMm(g)}`} />
              <DimH x1={40} x2={220} y={104} label={`board ${fmtMm(board)}`} side={1} />
              <DimV x={236} y1={55} y2={87} label={`T ${fmtMm(t)}`} side={1} />

              <ViewLabel x={16} y={140}>2 · Plan / length</ViewLabel>
              <rect x={40} y={155} width={220} height={28} fill="#d4b483" stroke="#241c16" strokeWidth={1.2} />
              <DimH x1={40} x2={260} y={150} label={`L ${fmtMm(upperTread?.length ?? p.width)}`} />
              <DimV x={274} y1={155} y2={183} label={`depth ${fmtMm(board)}`} side={1} />
              {treadsSame && (
                <text x={16} y={228} fontSize={9} fill="#9a3412" fontWeight={600}>
                  Same cut — upper & lower
                </text>
              )}
            </svg>
          </Card>

          {!treadsSame && lowerTread && (
            <Card
              title="Lower tread"
              qty={lowerTread.qty}
              cut={lowerTread.cut}
              where={`Different length from upper · landing span ${fmtMm(p.landingLength)} mm.`}
            >
              <svg viewBox="0 0 340 200" className="h-auto w-full">
                <rect width={340} height={200} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · Side</ViewLabel>
                <rect x={50} y={45} width={160} height={28} fill="#c4a574" stroke="#241c16" />
                <DimH x1={50} x2={210} y={36} label={`board ${fmtMm(board)}`} />
                <DimV x={36} y1={45} y2={73} label={`T ${fmtMm(t)}`} />
                <ViewLabel x={16} y={110}>2 · Length</ViewLabel>
                <rect x={50} y={125} width={220} height={22} fill="#d4b483" stroke="#241c16" />
                <DimH x1={50} x2={270} y={164} label={`L ${fmtMm(lowerTread.length)}`} side={1} />
              </svg>
            </Card>
          )}

          {/* RISER — only when Closed risers is on */}
          {p.showRisers && (
            <Card
              title="Riser board"
              qty={
                risersSame || !lowerRiser
                  ? riserQty
                  : (upperRiser?.qty ?? 0) +
                    (ontoMatchesRiser && sameDims(ontoLanding, upperRiser)
                      ? (ontoLanding?.qty ?? 0)
                      : 0)
              }
              cut={upperRiser?.cut ?? lowerRiser?.cut}
              where={
                risersSame
                  ? `Same board: upper + lower${ontoMatchesRiser ? " + onto landing" : ""}. Face height ≈ rise.`
                  : `Closed face under tread. Thick ${fmtMm(rt)} · rise ${fmtMm(r)}.`
              }
            >
              <svg viewBox="0 0 340 220" className="h-auto w-full">
                <rect width={340} height={220} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · End (thickness)</ViewLabel>
                <rect x={70} y={40} width={22} height={90} fill="#ddc7a2" stroke="#241c16" strokeWidth={1.2} />
                <DimV x={56} y1={40} y2={130} label={`rise ${fmtMm(r)}`} />
                <DimH x1={70} x2={92} y={148} label={`T ${fmtMm(rt)}`} side={1} />

                <ViewLabel x={150} y={16}>2 · Face / length</ViewLabel>
                <rect x={160} y={50} width={150} height={70} fill="#ead7b8" stroke="#241c16" strokeWidth={1.2} />
                <DimH x1={160} x2={310} y={42} label={`L ${fmtMm(upperRiser?.length ?? p.width)}`} />
                <DimV x={322} y1={50} y2={120} label={`H ${fmtMm(r)}`} side={1} />
                {risersSame && (
                  <text x={16} y={200} fontSize={9} fill="#9a3412" fontWeight={600}>
                    Same cut — upper & lower
                  </text>
                )}
              </svg>
            </Card>
          )}

          {p.showRisers && !risersSame && lowerRiser && (
            <Card
              title="Lower riser board"
              qty={lowerRiser.qty}
              cut={lowerRiser.cut}
              where={`Different length · ${fmtMm(lowerRiser.length)} mm.`}
            >
              <svg viewBox="0 0 300 160" className="h-auto w-full">
                <rect width={300} height={160} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · End</ViewLabel>
                <rect x={60} y={30} width={18} height={70} fill="#ddc7a2" stroke="#241c16" />
                <DimV x={48} y1={30} y2={100} label={`rise ${fmtMm(r)}`} />
                <ViewLabel x={120} y={16}>2 · Length</ViewLabel>
                <rect x={130} y={45} width={140} height={40} fill="#ead7b8" stroke="#241c16" />
                <DimH x1={130} x2={270} y={120} label={`L ${fmtMm(lowerRiser.length)}`} side={1} />
              </svg>
            </Card>
          )}

          {/* STRINGER — 3 views: stock side, end section, notch (needed for going/rise/throat) */}
          <Card
            title="Stringer"
            qty={
              stringersSame
                ? (upperStringer?.qty ?? 0) + (lowerStringer?.qty ?? 0)
                : (upperStringer?.qty ?? 0) + (lowerStringer?.qty ?? 0)
            }
            cut={upperStringer?.cut}
            where={
              stringersSame
                ? `Same stock upper+lower. Board ${fmtMm(st)}×${fmtMm(sw)} × ${fmtMm(stockLen)}.`
                : `Upper stock ${fmtMm(stockLen)} · lower ${fmtMm(lowerStock)}. Board ${fmtMm(st)} thick × ${fmtMm(sw)} wide.`
            }
          >
            <svg viewBox="0 0 380 320" className="h-auto w-full">
              <rect width={380} height={320} fill="#fffdf8" />

              {/* View 1: full stock side — length × board width */}
              <ViewLabel x={12} y={14}>1 · Side (stock)</ViewLabel>
              <rect
                x={30}
                y={35}
                width={200}
                height={44}
                fill="#a67c52"
                stroke="#241c16"
                strokeWidth={1.2}
              />
              <DimH x1={30} x2={230} y={28} label={`stock L ${fmtMm(stockLen)}`} />
              <DimV x={244} y1={35} y2={79} label={`W ${fmtMm(sw)}`} side={1} />
              {!stringersSame && (
                <text x={30} y={96} fontSize={9} fill="#6b6258">
                  Lower stock L {fmtMm(lowerStock)} — cut separately if different
                </text>
              )}

              {/* View 2: end section — thickness × board width */}
              <ViewLabel x={280} y={14}>2 · End</ViewLabel>
              <rect
                x={300}
                y={35}
                width={28}
                height={70}
                fill="#8d6b4a"
                stroke="#241c16"
                strokeWidth={1.2}
              />
              <DimH x1={300} x2={328} y={28} label={`T ${fmtMm(st)}`} />
              <DimV x={342} y1={35} y2={105} label={`W ${fmtMm(sw)}`} side={1} />

              {/* View 3: notch detail — going, rise, throat */}
              <ViewLabel x={12} y={120}>3 · Notch (cut into board)</ViewLabel>
              {(() => {
                const s = Math.min(70 / g, 70 / r);
                const Gw = g * s;
                const Rw = r * s;
                const Tw = Math.max(8, t * s);
                const Nw = nose * s;
                const RTw = Math.max(5, rt * s);
                const throatW = throat * s;
                const hyp = Math.hypot(Gw, Rw);
                const ux = Gw / hyp;
                const uy = Rw / hyp;
                const px = Rw / hyp;
                const py = -Gw / hyp;
                const ibx = Gw + throatW * px;
                const iby = throatW * py;
                const along = (d: number): [number, number] => [
                  ibx + d * ux,
                  iby + d * uy,
                ];
                const b0 = along(-hyp * 0.7);
                const b1 = along(hyp * 1.2);
                const ox = 80;
                const oy = 250;
                const S = (x: number, y: number): [number, number] => [ox + x, oy - y];
                const poly = (pts: [number, number][]) =>
                  pts.map(([x, y]) => S(x, y).join(",")).join(" ");
                const [sx0] = S(-Nw, 0);
                const [sx1] = S(Gw, 0);
                const [, tyTop] = S(0, Tw);
                const [rx0] = S(Gw, 0);
                const [, ryTop] = S(Gw, Rw);
                const [ix, iy] = S(Gw, 0);
                const [tx, ty] = S(ibx, iby);
                const [thx, thy] = S(ibx + px * 22, iby + py * 22);
                return (
                  <>
                    <polygon
                      points={poly([b0, [0, -Rw], [0, 0], [Gw, 0], [Gw, Rw], b1])}
                      fill="#a67c52"
                      stroke="#241c16"
                      strokeWidth={1.2}
                    />
                    <rect
                      x={sx0}
                      y={tyTop}
                      width={sx1 - sx0}
                      height={Tw}
                      fill="#c4a574"
                      stroke="#241c16"
                    />
                    {p.showRisers && (
                      <rect
                        x={rx0}
                        y={ryTop}
                        width={RTw}
                        height={Math.max(4, Rw - Tw)}
                        fill="#ddc7a2"
                        stroke="#241c16"
                      />
                    )}
                    <polyline
                      points={poly([[0, -Rw], [0, 0], [Gw, 0], [Gw, Rw]])}
                      fill="none"
                      stroke="#241c16"
                      strokeWidth={1.5}
                    />
                    <DimH
                      x1={S(0, 0)[0]}
                      x2={S(Gw, 0)[0]}
                      y={oy + 14}
                      label={`going ${fmtMm(g)}`}
                      side={1}
                    />
                    <DimV
                      x={S(Gw + RTw + 12, 0)[0]}
                      y1={S(Gw, 0)[1]}
                      y2={S(Gw, Rw)[1]}
                      label={`rise ${fmtMm(r)}`}
                      side={1}
                    />
                    <DimH
                      x1={S(-Nw, Tw)[0]}
                      x2={S(0, Tw)[0]}
                      y={tyTop - 10}
                      label={`nose ${fmtMm(nose)}`}
                    />
                    <line x1={ix} y1={iy} x2={tx} y2={ty} stroke="#9a3412" strokeWidth={1} />
                    <text x={thx} y={thy} fontSize={10} fill="#9a3412" fontWeight={600} textAnchor="middle">
                      throat {fmtMm(throat)}
                    </text>
                    <text x={220} y={160} fontSize={9} fill="#6b6258">
                      Pitch {fmtMm(model.pitchDeg)}°
                    </text>
                    <text x={220} y={174} fontSize={9} fill="#6b6258">
                      Board T×W×L =
                    </text>
                    <text x={220} y={188} fontSize={10} fill="#9a3412" fontWeight={600}>
                      {fmtMm(st)}×{fmtMm(sw)}×{fmtMm(stockLen)}
                    </text>
                  </>
                );
              })()}
            </svg>
          </Card>

          {/* LANDING TOP — 2 views */}
          {landingTop && (
            <Card
              title="Landing finished top"
              qty={landingTop.qty}
              cut={landingTop.cut}
              where={`Platform at ${fmtMm(model.landingHeight)} mm · nosing into room.`}
            >
              <svg viewBox="0 0 340 220" className="h-auto w-full">
                <rect width={340} height={220} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · Plan</ViewLabel>
                <rect x={40} y={40} width={140} height={90} fill="#d4b483" stroke="#241c16" strokeWidth={1.2} />
                <rect x={40} y={130} width={140} height={12} fill="#c4a574" stroke="#241c16" />
                <DimH x1={40} x2={180} y={32} label={`L ${fmtMm(p.landingLength)}`} />
                <DimV x={28} y1={40} y2={130} label={`W ${fmtMm(p.landingWidth)}`} />
                <DimV x={196} y1={130} y2={142} label={`+nose ${fmtMm(nose)}`} side={1} />

                <ViewLabel x={230} y={16}>2 · Edge</ViewLabel>
                <rect x={250} y={50} width={50} height={22} fill="#c4a574" stroke="#241c16" />
                <DimV x={236} y1={50} y2={72} label={`T ${fmtMm(t)}`} />
                <DimH x1={250} x2={300} y={90} label={`depth`} side={1} />
              </svg>
            </Card>
          )}

          {/* HEADER — 2 views */}
          {header && (
            <Card
              title="Top header"
              qty={header.qty}
              cut={header.cut}
              where="Joist at loft opening — last tread meets 2nd floor."
            >
              <svg viewBox="0 0 340 200" className="h-auto w-full">
                <rect width={340} height={200} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · End</ViewLabel>
                <rect
                  x={70}
                  y={40}
                  width={36}
                  height={80}
                  fill="#4e3d30"
                  stroke="#241c16"
                  strokeWidth={1.2}
                />
                <DimH x1={70} x2={106} y={32} label={`T ${fmtMm(header.thickness)}`} />
                <DimV x={56} y1={40} y2={120} label={`H ${fmtMm(header.width)}`} />

                <ViewLabel x={160} y={16}>2 · Length</ViewLabel>
                <rect x={170} y={70} width={140} height={28} fill="#6f5138" stroke="#241c16" />
                <DimH x1={170} x2={310} y={62} label={`L ${fmtMm(header.length)}`} />
                <DimV x={322} y1={70} y2={98} label={`H`} side={1} />
              </svg>
            </Card>
          )}

          {/* NEWEL — 2 views */}
          {(newelBot || newelTop) && (
            <Card
              title={newelsSame ? "Newel post" : "Newel posts"}
              qty={(newelBot?.qty ?? 0) + (newelTop?.qty ?? 0)}
              cut={newelBot?.cut ?? newelTop?.cut}
              where={
                newelsSame
                  ? `Same cut bottom+top · 90×90 × ${fmtMm(newelBot?.length ?? newelTop?.length ?? 0)}.`
                  : "Same section · different heights — cut separately."
              }
            >
              <svg viewBox="0 0 340 220" className="h-auto w-full">
                <rect width={340} height={220} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · Side</ViewLabel>
                <rect x={60} y={35} width={36} height={130} fill="#5c4632" stroke="#241c16" strokeWidth={1.2} />
                <DimH x1={60} x2={96} y={28} label="90" />
                <DimV
                  x={110}
                  y1={35}
                  y2={165}
                  label={
                    newelsSame
                      ? `H ${fmtMm(newelBot?.length ?? newelTop?.length ?? 0)}`
                      : `bot ${fmtMm(newelBot?.length ?? 0)}`
                  }
                  side={1}
                />
                {!newelsSame && newelTop && (
                  <text x={130} y={100} fontSize={10} fill="#6b6258">
                    Top H {fmtMm(newelTop.length)}
                  </text>
                )}

                <ViewLabel x={220} y={16}>2 · End</ViewLabel>
                <rect x={250} y={50} width={50} height={50} fill="#5c4632" stroke="#241c16" />
                <DimH x1={250} x2={300} y={42} label="90" />
                <DimV x={312} y1={50} y2={100} label="90" side={1} />
                {newelsSame && (
                  <text x={16} y={205} fontSize={9} fill="#9a3412" fontWeight={600}>
                    Same cut — bottom & top
                  </text>
                )}
              </svg>
            </Card>
          )}

          {/* BALUSTER — 2 views; HANDRAIL — 2 views (separate cards keep each cut clear) */}
          {p.balustrade && balusterQty > 0 && (
            <Card
              title="Baluster"
              qty={balusterQty}
              cut={`${fmtMm(p.balusterSize)}×${fmtMm(p.balusterSize)}×…`}
              where={`${p.balustersPerStep === "2" ? "2 per step" : p.balustersPerStep === "1" ? "1 per step" : p.balustersPerStep === "1/2" ? "1 per 2 steps" : "1 per 3 steps"} · lengths vary with pitch.`}
            >
              <svg viewBox="0 0 300 200" className="h-auto w-full">
                <rect width={300} height={200} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · Side</ViewLabel>
                <rect x={70} y={40} width={18} height={110} fill="#ead7b8" stroke="#241c16" />
                <DimH x1={70} x2={88} y={32} label={`${fmtMm(p.balusterSize)}`} />
                <DimV x={100} y1={40} y2={150} label="cut length (varies)" side={1} />

                <ViewLabel x={180} y={16}>2 · End</ViewLabel>
                <rect x={210} y={50} width={40} height={40} fill="#ead7b8" stroke="#241c16" />
                <DimH x1={210} x2={250} y={42} label={`${fmtMm(p.balusterSize)}`} />
                <DimV x={262} y1={50} y2={90} label={`${fmtMm(p.balusterSize)}`} side={1} />
              </svg>
            </Card>
          )}

          {handrail && (
            <Card
              title="Handrail"
              qty={handrail.qty}
              cut={handrail.cut}
              where={`Follows pitch ${fmtMm(model.pitchDeg)}° · section 45×70.`}
            >
              <svg viewBox="0 0 340 180" className="h-auto w-full">
                <rect width={340} height={180} fill="#fffdf8" />
                <ViewLabel x={16} y={16}>1 · Side (along rail)</ViewLabel>
                <rect
                  x={40}
                  y={50}
                  width={180}
                  height={28}
                  fill="#b08968"
                  stroke="#241c16"
                  transform="rotate(-18 40 50)"
                />
                <DimH x1={40} x2={200} y={120} label={`L ${fmtMm(handrail.length)}`} side={1} />

                <ViewLabel x={230} y={16}>2 · End</ViewLabel>
                <rect x={255} y={45} width={36} height={50} fill="#b08968" stroke="#241c16" />
                <DimH x1={255} x2={291} y={38} label="45" />
                <DimV x={304} y1={45} y2={95} label="70" side={1} />
              </svg>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
