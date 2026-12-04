import jsPDF from "jspdf";

type RGB = [number, number, number];

const SEV: Record<string, { color: RGB; label: string }> = {
  CRITICAL: { color: [153, 27, 27], label: "CRITICAL" },
  HIGH: { color: [220, 38, 38], label: "HIGH" },
  MEDIUM: { color: [217, 119, 6], label: "MEDIUM" },
  LOW: { color: [37, 99, 235], label: "LOW" },
  INFO: { color: [107, 114, 128], label: "INFO" },
};
const ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
const INK: RGB = [17, 24, 39];
const MUTED: RGB = [107, 114, 128];
const LINE: RGB = [229, 231, 235];

// The built-in PDF fonts only cover Latin-1: replace common symbols and drop the rest (emoji etc.)
function clean(value: unknown): string {
  return String(value ?? "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[→⇒]/g, "->")
    .replace(/•/g, "-")
    .replace(/\t/g, "  ")
    .replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

export function exportPdfReport(scan: any, save = true): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14; // margin
  const CW = W - 2 * M; // content width
  let y = 0;

  const setColor = (c: RGB) => doc.setTextColor(c[0], c[1], c[2]);
  const fill = (c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
  const ensure = (h: number) => {
    if (y + h > H - 16) {
      doc.addPage();
      y = 16;
    }
  };
  const wrap = (text: string, width: number, size: number, style = "normal", font = "helvetica") => {
    doc.setFont(font, style);
    doc.setFontSize(size);
    return doc.splitTextToSize(clean(text), width) as string[];
  };
  const lineH = (size: number) => size * 0.42;
  const heading = (text: string) => {
    ensure(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    setColor(INK);
    doc.text(text, M, y);
    y += 2;
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
    doc.line(M, y, W - M, y);
    y += 6;
  };

  // ---------------------------------------------------------------- header band
  fill([15, 23, 42]);
  doc.rect(0, 0, W, 32, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text("COACH", M, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Security Report", M + 30, 14);
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  const repo = clean(scan.repoUrl || scan.repoName || "repository");
  doc.text(doc.splitTextToSize(repo, CW)[0], M, 22);
  doc.text(
    clean(`Scan ${String(scan.scan_id || "").slice(0, 8)}${scan.ref ? "  |  " + scan.ref : ""}  |  ${new Date().toLocaleString()}`),
    M,
    27,
  );
  y = 42;

  // ---------------------------------------------------------------- summary
  const score = Number(scan.security_score ?? 0);
  const scoreColor: RGB = score >= 80 ? [22, 163, 74] : score >= 60 ? [202, 138, 4] : [220, 38, 38];
  doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  doc.roundedRect(M, y, 40, 30, 2, 2, "S");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  setColor(scoreColor);
  doc.text(String(score), M + 20, y + 15, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  setColor(MUTED);
  doc.text("SCORE / 100", M + 20, y + 23, { align: "center" });

  const sev = scan.severities || {};
  const boxW = (CW - 44 - 4 * 3) / 4;
  ["CRITICAL", "HIGH", "MEDIUM", "LOW"].forEach((s, i) => {
    const x = M + 44 + i * (boxW + 3);
    fill(SEV[s].color);
    doc.roundedRect(x, y, boxW, 30, 2, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(String(sev[s] || 0), x + boxW / 2, y + 15, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(s, x + boxW / 2, y + 23, { align: "center" });
  });
  y += 38;

  const langs = Object.keys(scan.languages || {}).join(", ") || "none detected";
  doc.setFontSize(9);
  setColor(MUTED);
  doc.text(clean(`Languages: ${langs}    Total findings: ${scan.total_issues ?? (scan.vulnerabilities || []).length}`), M, y);
  y += 6;

  if (scan.incomplete) {
    const msg = wrap("Incomplete scan: some checks could not run, so this report does not cover them (see Scanners).", CW - 8, 9);
    const h = msg.length * lineH(9) + 6;
    fill([254, 243, 199]);
    doc.roundedRect(M, y, CW, h, 1.5, 1.5, "F");
    doc.setTextColor(146, 64, 14);
    doc.text(msg, M + 4, y + 5);
    y += h + 4;
  }

  (scan.notes || []).forEach((note: string) => {
    const msg = wrap(note, CW - 8, 9);
    const h = msg.length * lineH(9) + 6;
    ensure(h + 4);
    fill([254, 243, 199]);
    doc.roundedRect(M, y, CW, h, 1.5, 1.5, "F");
    doc.setTextColor(146, 64, 14);
    doc.text(msg, M + 4, y + 5);
    y += h + 4;
  });

  // ---------------------------------------------------------------- scanners
  const scanners = (scan.scanners || []).filter((s: any) => s.status !== "skipped");
  if (scanners.length) {
    y += 2;
    heading("Scanners");
    doc.setFontSize(9);
    scanners.forEach((s: any) => {
      ensure(6);
      doc.setFont("helvetica", "bold");
      setColor(INK);
      doc.text(clean(s.name), M, y);
      doc.setFont("helvetica", "normal");
      setColor(MUTED);
      doc.text(clean(s.category), M + 40, y);
      const ok = s.status === "ok";
      setColor(ok ? [22, 163, 74] : [202, 138, 4]);
      const result = ok ? `${s.findings} finding(s)` : `${s.status}: ${s.detail || ""}`;
      doc.text(doc.splitTextToSize(clean(result), CW - 80)[0], M + 80, y);
      y += 5.5;
    });
    y += 4;
  }

  // ---------------------------------------------------------------- recommendations
  const recs: string[] = scan.recommendations || [];
  if (recs.length) {
    heading("AI recommendations");
    recs.forEach((r, i) => {
      const lines = wrap(`${i + 1}. ${r}`, CW, 9);
      ensure(lines.length * lineH(9) + 2);
      setColor(INK);
      doc.text(lines, M, y);
      y += lines.length * lineH(9) + 2;
    });
    y += 4;
  }

  // ---------------------------------------------------------------- findings
  const vulns = [...(scan.vulnerabilities || [])].sort(
    (a: any, b: any) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity),
  );
  heading(`Findings (${vulns.length})`);
  if (!vulns.length) {
    doc.setFontSize(10);
    setColor([22, 163, 74]);
    doc.text("No findings.", M, y);
  }
  const inner = CW - 8;
  vulns.forEach((v: any) => {
    const s = SEV[v.severity] || SEV.INFO;
    const title = wrap(v.description, inner - 24, 10, "bold");
    const loc = wrap(`${v.file_path || "-"}${v.line_number ? ":" + v.line_number : ""}`, inner, 8, "normal", "courier");
    const rule = String(v.rule_id || "").split(".").pop() || "";
    const metaText = [v.category, v.tool, (v.cwe || []).join(" "), rule].filter(Boolean).join("  |  ");
    const meta = wrap(metaText, inner, 8);
    const fixText = v.fixed_version
      ? `Fix: upgrade ${v.package || "the package"} to ${v.fixed_version}`
      : v.ai_fix
        ? `AI fix: ${v.ai_fix}`
        : "";
    const fix = fixText ? wrap(fixText, inner, 9) : [];
    const code = v.code ? wrap(v.code.slice(0, 300), inner - 4, 8, "normal", "courier").slice(0, 4) : [];

    const h =
      4 + title.length * lineH(10) + 1 + loc.length * lineH(8) + meta.length * lineH(8) +
      (fix.length ? fix.length * lineH(9) + 2 : 0) + (code.length ? code.length * lineH(8) + 4 : 0) + 2;
    ensure(h);
    const top = y;
    fill([249, 250, 251]);
    doc.rect(M, top, CW, h, "F");
    fill(s.color);
    doc.rect(M, top, 1.6, h, "F");

    let yy = top + 5;
    // severity pill
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    const pillW = doc.getTextWidth(s.label) + 4;
    doc.roundedRect(W - M - pillW - 3, yy - 3.4, pillW, 4.6, 1, 1, "F");
    doc.setTextColor(255, 255, 255);
    doc.text(s.label, W - M - pillW - 1, yy);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    setColor(INK);
    doc.text(title, M + 5, yy);
    yy += title.length * lineH(10) + 1;

    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    setColor([55, 65, 81]);
    doc.text(loc, M + 5, yy);
    yy += loc.length * lineH(8);

    doc.setFont("helvetica", "normal");
    setColor(MUTED);
    doc.text(meta, M + 5, yy);
    yy += meta.length * lineH(8);

    if (fix.length) {
      yy += 1;
      doc.setFontSize(9);
      setColor(v.fixed_version ? [21, 128, 61] : [109, 40, 217]);
      doc.text(fix, M + 5, yy);
      yy += fix.length * lineH(9) + 1;
    }
    if (code.length) {
      const ch = code.length * lineH(8) + 3;
      fill([243, 244, 246]);
      doc.rect(M + 5, yy - 2.5, inner, ch, "F");
      doc.setFont("courier", "normal");
      doc.setFontSize(8);
      setColor(INK);
      doc.text(code, M + 7, yy + 0.5);
    }
    y = top + h + 3;
  });

  // ---------------------------------------------------------------- footer
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setColor(MUTED);
    doc.text("Generated by Coach", M, H - 8);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 8, { align: "right" });
  }

  const name = clean(scan.repoName || "repository").replace(/[^\w.-]+/g, "_");
  if (save) doc.save(`coach-report-${name}.pdf`);
  return doc;
}
