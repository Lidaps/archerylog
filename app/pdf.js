import { face, value } from "./target.js";
import { stats } from "./stats.js";
import { date, number as fmt } from "./ui.js";
export async function pdf(report, parts, share) {
  if (!Object.keys(parts).length) return alert("Abschnitt auswählen.");
  const doc = new window.jspdf.jsPDF({ format: "a4", compress: true });
  let y = 28;
  function header() {
    doc
      .setTextColor("#123348")
      .setFontSize(15)
      .text("ArcheryLog   /   Trainingsbericht", 16, 16);
    doc.setFontSize(9).text(date(Date.now()), 194, 16, { align: "right" });
    doc.setDrawColor("#007361").line(16, 20, 194, 20);
  }
  header();
  function space(h) {
    if (y + h > 277) {
      doc.addPage();
      header();
      y = 28;
    }
  }
  function line(text, size = 10) {
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(
      String(text).replaceAll("σ", "Std."),
      176,
    )) {
      space(size * 0.6);
      doc.setFontSize(size).text(part, 16, y);
      y += size * 0.6;
    }
  }
  function title(t) {
    space(22);
    y += 4;
    line(t, 14);
  }
  function entries(obj) {
    line(
      Object.entries(obj)
        .map(([k, v]) => k + " " + v)
        .join("   |   "),
    );
  }
  function chart(label, values, bars = false) {
    if (!values.length) return;
    space(61);
    title(label);
    const max = Math.max(...values, 1),
      x = (i) => 21 + (163 * i) / Math.max(values.length - 1, 1),
      py = (v) => y + 36 - (30 * v) / max;
    doc
      .setDrawColor("#15665d")
      .setFillColor("#15665d")
      .setFontSize(8)
      .line(18, y + 36, 190, y + 36);
    values.forEach((v, i) => {
      if (bars) doc.rect(x(i) - 4, py(v), 8, (30 * v) / max, "F");
      else {
        if (i) doc.line(x(i - 1), py(values[i - 1]), x(i), py(v));
        doc.circle(x(i), py(v), 0.85, "F");
      }
      if (!(i % Math.ceil(values.length / 11))) {
        doc.text(fmt(v), x(i), py(v) - 2, { align: "center" });
        doc.text(String(bars ? i || "M" : i + 1), x(i), y + 41, {
          align: "center",
        });
      }
    });
    y += 47;
  }
  if (parts.part0) {
    title("Ergebnisse");
    if (report.rows.length)
      line(
        "Zeitraum   " +
          date(report.rows[0].raw.start) +
          " bis " +
          date(report.rows.at(-1).raw.start),
      );
    entries(report.counts);
    entries(report.compare);
    line("M bis 10   /   " + report.result.bins.join("   |   "));
    for (const { raw: s } of report.rows)
      line(
        date(s.start) +
          "   " +
          s.person.name +
          "   " +
          s.place.name +
          "   " +
          s.bow +
          "   " +
          s.distance +
          " m   " +
          face.name +
          "   " +
          s.kind +
          "   " +
          stats(s.ends.flatMap((e) => e.arrows)).total +
          " Ringe",
      );
  }
  if (parts.part4) {
    title("Analysefilter");
    line(report.filters);
    entries(report.counts);
    entries(report.compare);
    for (const { raw, s } of report.rows) {
      const ids = new Set(s.ends.flatMap((e) => e.arrows.map((a) => a.id)));
      line(
        date(raw.start) +
          " " +
          raw.person.name +
          "   " +
          (ids.size ? "berücksichtigt" : "ausgeschlossen"),
      );
      raw.ends.forEach((e, i) => {
        const omitted = e.arrows.flatMap((a, j) =>
          ids.has(a.id) ? [] : [j + 1],
        );
        if (omitted.length)
          line("Passe " + (i + 1) + " ohne Nr. " + omitted.join(", "));
      });
    }
  }
  if (parts.part1) chart("Ringverteilung", report.result.bins, true);
  for (const {
    title: t,
    best,
    charts,
    g,
    dimensions,
    points,
  } of report.groups) {
    if (parts.part0) {
      title(t);
      line("Beste Auswahl je Pfeilzahl");
      best.forEach((v) => line(v));
    }
    if (parts.part1) {
      title(t);
      charts.forEach(([k, v]) => chart(k, v));
    }
    if (parts.part2) {
      space(133);
      title(t);
      space(110);
      const scale = 46 / Math.max(225, g ? g.radius + g.offset : 0),
        cx = 104,
        cy = y + 48;
      doc.setLineWidth(0.16);
      for (let i = 10; i > 0; i--)
        doc
          .setDrawColor(i === 7 ? "#ffffff" : "#111111")
          .setFillColor(face.colors[Math.floor((i - 1) / 2)])
          .circle(cx, cy, i * face.step * scale, "FD");
      doc.setDrawColor("#222222").circle(cx, cy, 10 * scale);
      for (const { point: p } of points)
        if (p)
          doc
            .setDrawColor("#ffffff")
            .setFillColor("#422170")
            .circle(cx + p.x * scale, cy + p.y * scale, 0.9, "FD");
      if (g) {
        const x = cx + g.x * scale,
          b = cy + g.y * scale;
        doc
          .setDrawColor("#00604f")
          .setLineWidth(0.45)
          .circle(x, b, g.radius * scale)
          .line(cx, cy, x, b)
          .line(x - 3, b, x + 3, b)
          .line(x, b - 3, x, b + 3);
      }
      y += 101;
      line("Schätzwerte · " + (g?.n || 0) + " Positionen · Kreuz = Mittelwert");
      entries(dimensions);
    }
  }
  if (parts.part3)
    for (const { raw: s, s: filtered } of report.rows) {
      title(date(s.start) + "   " + s.person.name + "   " + s.place.name);
      line(
        [
          s.kind,
          s.distance + " m",
          s.bow,
          face.name,
          Math.round(((s.finished || Date.now()) - s.start) / 60000) + " min",
        ].join("   |   "),
      );
      function columns(values, heading = false) {
        doc
          .setFillColor(heading ? "#dceae8" : "#f2f6f7")
          .rect(16, y - 4.8, 178, 7, "F");
        doc.setFontSize(10);
        values.forEach((v, i) =>
          doc.text(String(v), [18, 38, 103, 127, 150, 175][i], y),
        );
        y += 8;
      }
      const headings = [
        "Passe",
        "Einzelwerte *",
        "Ringe",
        "Ø",
        "Auswahl",
        "Pfeile",
      ];
      space(17);
      columns(headings, true);
      s.ends.forEach((e, i) => {
        if (y + 8 > 277) {
          space(8);
          columns(headings, true);
        }
        const a = stats(e.arrows),
          chosen = stats(filtered.ends[i].arrows);
        columns([
          i + 1,
          e.arrows
            .map((p) => (value(p) || "M") + (p.manual !== null ? "*" : ""))
            .join("  "),
          a.total,
          fmt(a.avg),
          chosen.total,
          chosen.n,
        ]);
      });
      line("* manuell korrigiert   /   Auswahl und Pfeile nach Filter", 9);
      if (s.note) line("Bemerkungen · " + s.note);
    }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc
      .setFontSize(9)
      .text("ArcheryLog    /    " + i + " von " + pages, 194, 288, {
        align: "right",
      });
  }
  const file = new File([doc.output("blob")], "ArcheryLog.pdf", {
    type: "application/pdf",
  });
  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  doc.save(file.name);
}
