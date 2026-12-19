import { jsPDF } from "jspdf";
import type { CutRow, StairModel } from "./types";
import { fmtMm } from "./params";

const BTN_CLS =
  "rounded border border-[#d9cdb8] bg-[var(--panel)] px-2 py-1 text-xs hover:border-[var(--accent)]";

export { BTN_CLS as exportBtnClass };

export function cutListToCsv(rows: CutRow[]): string {
  const header = [
    "id",
    "group",
    "name",
    "qty",
    "thickness_mm",
    "width_mm",
    "length_mm",
    "cut",
    "angle",
    "material",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        csv(r.group),
        csv(r.name),
        r.qty,
        Math.round(r.thickness),
        Math.round(r.width),
        Math.round(r.length),
        csv(r.cut),
        csv(r.angle ?? ""),
        csv(r.material),
      ].join(","),
    );
  }
  return lines.join("\n");
}

function csv(s: string) {
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function cutListToJson(model: StairModel): string {
  return JSON.stringify(
    {
      params: model.params,
      derived: {
        riser: model.riser,
        going: model.going,
        pitchDeg: model.pitchDeg,
        blondel: model.blondel,
        landingHeight: model.landingHeight,
        treadDepth: model.treadDepth,
        upperWaist: model.upper.throat,
      },
      cutList: model.cutList,
    },
    null,
    2,
  );
}

export function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSvg(filename: string, svgEl: SVGSVGElement | null) {
  if (!svgEl) return;
  const clone = prepareSvgClone(svgEl);
  const text = new XMLSerializer().serializeToString(clone);
  downloadText(filename, text, "image/svg+xml;charset=utf-8");
}

function prepareSvgClone(svgEl: SVGSVGElement): SVGSVGElement {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (!clone.getAttribute("viewBox") && svgEl.viewBox.baseVal) {
    const vb = svgEl.viewBox.baseVal;
    clone.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
  }
  return clone;
}

function svgSize(svg: SVGSVGElement): { w: number; h: number } {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) return { w: vb.width, h: vb.height };
  const w = Number(svg.getAttribute("width")) || 800;
  const h = Number(svg.getAttribute("height")) || 600;
  return { w, h };
}

/** Rasterize SVG to PNG data URL at a crisp pixel size. */
export async function svgToPngDataUrl(
  svgEl: SVGSVGElement,
  scale = 2.5,
): Promise<{ dataUrl: string; w: number; h: number }> {
  const clone = prepareSvgClone(svgEl);
  const { w, h } = svgSize(svgEl);
  clone.setAttribute("width", String(w));
  clone.setAttribute("height", String(h));
  const xml = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("SVG image failed to load"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No canvas context");
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/png"), w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function addSheetHeader(
  doc: jsPDF,
  title: string,
  subtitle: string,
  pageW: number,
) {
  doc.setFillColor(255, 253, 248);
  doc.rect(0, 0, pageW, 18, "F");
  doc.setDrawColor(228, 217, 200);
  doc.setLineWidth(0.3);
  doc.line(10, 16, pageW - 10, 16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(36, 28, 22);
  doc.text(title, 12, 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(107, 98, 88);
  doc.text(subtitle, 12, 14);
}

function fitImageOnPage(
  pageW: number,
  pageH: number,
  imgW: number,
  imgH: number,
  margin: number,
  top: number,
): { x: number; y: number; w: number; h: number } {
  const maxW = pageW - margin * 2;
  const maxH = pageH - top - margin;
  const scale = Math.min(maxW / imgW, maxH / imgH);
  const w = imgW * scale;
  const h = imgH * scale;
  return {
    x: (pageW - w) / 2,
    y: top + (maxH - h) / 2,
    w,
    h,
  };
}

/** Download one formatted A4 landscape PDF page from an SVG drawing. */
export async function downloadSvgAsPdf(
  svgEl: SVGSVGElement | null,
  filename: string,
  title: string,
  subtitle = "",
) {
  if (!svgEl) return;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  addSheetHeader(doc, title, subtitle, pageW);
  const { dataUrl, w, h } = await svgToPngDataUrl(svgEl, 2.8);
  const box = fitImageOnPage(pageW, pageH, w, h, 10, 20);
  doc.addImage(dataUrl, "PNG", box.x, box.y, box.w, box.h);
  doc.setFontSize(7);
  doc.setTextColor(140, 130, 118);
  doc.text("Loft stair · dimensions in mm", 12, pageH - 6);
  doc.save(filename);
}

function addCutListPages(doc: jsPDF, model: StairModel) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  let y = 24;
  const lineH = 5.2;

  const newPage = (first: boolean) => {
    if (!first) doc.addPage("a4", "landscape");
    addSheetHeader(
      doc,
      "Parts cut list",
      `Rise ${fmtMm(model.riser)} · going ${fmtMm(model.going)} · pitch ${fmtMm(model.pitchDeg)}° · ${model.cutList.reduce((s, r) => s + r.qty, 0)} pieces`,
      pageW,
    );
    y = 24;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(107, 98, 88);
    doc.text("ID", margin, y);
    doc.text("Name", margin + 14, y);
    doc.text("Qty", margin + 78, y);
    doc.text("Cut T×W×L mm", margin + 90, y);
    doc.text("Angle", margin + 145, y);
    doc.text("Material", margin + 175, y);
    y += 3;
    doc.setDrawColor(228, 217, 200);
    doc.line(margin, y, pageW - margin, y);
    y += 5;
  };

  newPage(true);
  let lastGroup = "";
  for (const r of model.cutList) {
    if (y > pageH - 14) newPage(false);
    if (r.group !== lastGroup) {
      if (y > pageH - 22) newPage(false);
      lastGroup = r.group;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(154, 52, 18);
      doc.text(r.group.toUpperCase(), margin, y);
      y += lineH;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(36, 28, 22);
    doc.text(r.id, margin, y);
    doc.text(r.name.slice(0, 42), margin + 14, y);
    doc.text(String(r.qty), margin + 78, y);
    doc.setFont("courier", "normal");
    doc.text(r.cut, margin + 90, y);
    doc.setFont("helvetica", "normal");
    doc.text(r.angle ?? "—", margin + 145, y);
    doc.text(r.material.slice(0, 28), margin + 175, y);
    y += lineH;
  }
}

async function addDiagramPages(
  doc: jsPDF,
  root: HTMLElement | null,
  model: StairModel,
) {
  if (!root) return;
  const svgs = [...root.querySelectorAll("svg")] as SVGSVGElement[];
  if (!svgs.length) return;

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  const gap = 6;
  const cols = 2;
  const rows = 2;
  const cellW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
  const headerH = 20;
  const cellH = (pageH - headerH - margin - gap * (rows - 1)) / rows;

  const perPage = cols * rows;
  for (let i = 0; i < svgs.length; i += perPage) {
    doc.addPage("a4", "landscape");
    addSheetHeader(
      doc,
      "Cut list — part dimensions",
      `Sheet ${Math.floor(i / perPage) + 1} · rise ${fmtMm(model.riser)} · going ${fmtMm(model.going)}`,
      pageW,
    );
    const chunk = svgs.slice(i, i + perPage);
    for (let j = 0; j < chunk.length; j++) {
      const col = j % cols;
      const row = Math.floor(j / cols);
      const x0 = margin + col * (cellW + gap);
      const y0 = headerH + row * (cellH + gap);
      try {
        const { dataUrl, w, h } = await svgToPngDataUrl(chunk[j], 2.2);
        const scale = Math.min((cellW - 4) / w, (cellH - 4) / h);
        const dw = w * scale;
        const dh = h * scale;
        doc.setDrawColor(228, 217, 200);
        doc.setFillColor(255, 253, 248);
        doc.roundedRect(x0, y0, cellW, cellH, 1.5, 1.5, "FD");
        doc.addImage(
          dataUrl,
          "PNG",
          x0 + (cellW - dw) / 2,
          y0 + (cellH - dh) / 2,
          dw,
          dh,
        );
      } catch {
        /* skip broken svg */
      }
    }
  }
}

/** One multi-page PDF: plan, elevation, cut-list table, part diagrams. */
export async function downloadAllPagesPdf(opts: {
  model: StairModel;
  planSvg: SVGSVGElement | null;
  elevationSvg: SVGSVGElement | null;
  cutDiagramsRoot: HTMLElement | null;
  filename?: string;
}) {
  const { model, planSvg, elevationSvg, cutDiagramsRoot } = opts;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const p = model.params;

  const sub = `${fmtMm(p.totalRise)} rise · ${fmtMm(p.width)} wide · ${model.params.totalRisers} risers · pitch ${fmtMm(model.pitchDeg)}°`;

  // Cover / plan
  addSheetHeader(doc, "Loft stair — Plan", sub, pageW);
  if (planSvg) {
    const { dataUrl, w, h } = await svgToPngDataUrl(planSvg, 2.8);
    const box = fitImageOnPage(pageW, pageH, w, h, 10, 20);
    doc.addImage(dataUrl, "PNG", box.x, box.y, box.w, box.h);
  } else {
    doc.setFontSize(11);
    doc.text("Plan drawing unavailable", 12, 40);
  }

  // Elevation
  doc.addPage("a4", "landscape");
  addSheetHeader(doc, "Loft stair — Elevation", sub, pageW);
  if (elevationSvg) {
    const { dataUrl, w, h } = await svgToPngDataUrl(elevationSvg, 2.8);
    const box = fitImageOnPage(pageW, pageH, w, h, 10, 20);
    doc.addImage(dataUrl, "PNG", box.x, box.y, box.w, box.h);
  }

  // Cut list table
  addCutListPages(doc, model);

  // Part dimension diagrams
  await addDiagramPages(doc, cutDiagramsRoot, model);

  doc.save(opts.filename ?? "loft-stair-all.pdf");
}

/** Formatted PDF of the parts cut-list table only. */
export function downloadCutListPdf(model: StairModel, filename = "loft-stair-parts.pdf") {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  addCutListPages(doc, model);
  doc.save(filename);
}

/** Formatted PDF of cut-list dimension diagrams. */
export async function downloadCutDiagramsPdf(
  root: HTMLElement | null,
  model: StairModel,
  filename = "loft-stair-cut-diagrams.pdf",
) {
  if (!root) return;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  // placeholder first page removed — addDiagramPages always addPage
  // so create empty then delete, or special-case first
  const pageW = doc.internal.pageSize.getWidth();
  addSheetHeader(doc, "Cut list — part dimensions", "Preparing…", pageW);
  await addDiagramPages(doc, root, model);
  // Remove the placeholder page if we added diagram pages
  if (doc.getNumberOfPages() > 1) {
    doc.deletePage(1);
  }
  doc.save(filename);
}
