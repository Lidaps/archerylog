import {
  $,
  escape as esc,
  button,
  input,
  select,
  number as fmt,
  date,
  metrics,
  fields,
  chart,
  check,
} from "./ui.js";
import { target, face, value } from "./target.js";
import { arrows, group } from "./training.js";
import { stats, geometry, filtered } from "./stats.js";
import { pdf } from "./pdf.js";
function groupBy(list, key) {
  const groups = Object.create(null);
  for (const item of list) (groups[key(item)] ??= []).push(item);
  return groups;
}
const options = [
  "Übersicht",
  "Diagramme",
  "Schussbilder",
  "Tabellen",
  "Filter",
];
const name = (s) =>
  [s.person.name, s.distance + " m", face.name, s.bow, s.kind].join(" · ");
const label = (s) =>
  date(s.start) + " · " + s.person.name + " · " + s.place.name;
export function analysis(source, data, persist, multi = false) {
  const key = multi ? "all" : source[0].id,
    root = $("#analysis");
  let excluded = new Set(),
    report;
  function identity(k, title) {
    const items = new Map(source.map((s) => [s[k].id, s[k].name]));
    return select(k, title, [
      "Alle",
      ...Array.from(items, ([id, v]) => [id, v + " · " + id.slice(0, 4)]),
    ]);
  }
  const choice = (k, title, f) =>
    select(k, title, ["Alle", ...new Set(source.map(f))]);
  root.innerHTML = `<form id="filters">${multi ? `<section class="grid">${identity("person", "Schütze")}${identity("place", "Schießort")}${input("from", "Von", "", "date")}${input("to", "Bis", "", "date")}${choice("distance", "Entfernung (m)", (s) => s.distance)}${choice("bow", "Bogenart", (s) => s.bow)}${choice("kind", "Art", (s) => s.kind)}${choice("target", "Auflage", () => face.name)}${select("last", "Letzte Einheiten", ["Alle", 5, 10, 20, 50])}${check("archive", "Archiv einbeziehen", false)}</section>` : ""}
 <div class="row">${check("circle", "Gruppenkreis", data.settings.display === "Kreis")}${check("center", "Zentrum")}${check("ghost", "Ausgeschlossene zeigen", false)}${check("heat", "Heatmap", data.settings.display === "Heatmap")}</div></form>
 <div class="row">${button("Filter zurücksetzen", "reset")}${button("Filter speichern", "save")}${button("Filter laden", "load")}</div>
 <details><summary>PDF-Bericht erstellen</summary><form id="sections" class="row">${options.map((o, i) => check("part" + i, o)).join("")}</form>${button("PDF speichern", "pdf", "primary")} ${button("Teilen", "share")}</details>
 <div id="results"></div><div id="selection"></div>`;
  const form = $("#filters");
  function draw(rebuild = true) {
    const f = fields(form);
    const list = source
      .filter((s) => {
        if (!multi) return true;
        const d = new Date(s.start),
          day = [
            d.getFullYear(),
            ...[d.getMonth() + 1, d.getDate()].map((v) =>
              String(v).padStart(2, "0"),
            ),
          ].join("-");
        return (
          (!s.archived || f.archive) &&
          (!f.from || day >= f.from) &&
          (!f.to || day <= f.to) &&
          ["person", "place", "distance", "bow", "kind", "target"].every(
            (k) =>
              f[k] === "Alle" ||
              f[k] === String(k === "target" ? face.name : (s[k].id ?? s[k])),
          )
        );
      })
      .slice(0, Number(f.last) || Infinity)
      .reverse();
    const rows = list.map((s) => ({ raw: s, s: filtered(s, excluded) }));
    const included = rows.filter((r) => arrows(r.s).length);
    const original = stats(list.flatMap(arrows)),
      result = stats(included.flatMap((r) => arrows(r.s)));
    const groups = [];
    for (const entries of Object.values(groupBy(included, (r) => group(r.s)))) {
      const sessions = entries.map((r) => r.s),
        points = sessions.flatMap(arrows),
        g = geometry(points);
      const best = Object.values(
        groupBy(sessions, (s) => arrows(s).length),
      ).map((same) => {
        const top = same.sort(
          (a, b) => stats(arrows(b)).total - stats(arrows(a)).total,
        )[0];
        return (
          arrows(top).length +
          " Pfeile · " +
          stats(arrows(top)).total +
          " Ringe · " +
          date(top.start)
        );
      });
      const series = sessions.map((s) => geometry(arrows(s))).filter(Boolean);
      const charts = [
        ["Ø Ringe je Einheit", sessions.map((s) => stats(arrows(s)).avg)],
        ["Gruppengröße (mm)", series.map((g) => g.span)],
        ["Abweichung (mm)", series.map((g) => g.offset)],
      ];
      if (sessions.length === 1)
        charts.unshift([
          "Ø je gewählter Passe",
          sessions[0].ends
            .filter((e) => e.arrows.length)
            .map((e) => stats(e.arrows).avg),
        ]);
      const dimensions = g
        ? Object.fromEntries(
            Object.entries({
              "X nach rechts": g.x,
              "Y nach oben": -g.y,
              Abweichung: g.offset,
              Breite: g.width,
              Höhe: g.height,
              Gruppengröße: g.span,
              "Ø Abstand": g.mean,
              "σ X": g.sx,
              "σ Y": g.sy,
              Radius: g.radius,
            }).map(([k, v]) => [k, fmt(v) + " mm"]),
          )
        : {};
      groups.push({
        title: name(sessions[0]),
        points,
        g,
        best,
        charts,
        dimensions,
        raw: rows
          .filter((r) => group(r.raw) === group(sessions[0]))
          .flatMap((r) => arrows(r.raw)),
      });
    }
    const counts = {
      Einheiten: included.length,
      "Ausgeschlossene Einheiten": rows.length - included.length,
      "Alle Pfeile": original.n,
      Gewertet: result.n,
      Ausgeschlossen: original.n - result.n,
    };
    const compare = {
      Original: original.total + " · Ø " + fmt(original.avg),
      Gefiltert: result.total + " · Ø " + fmt(result.avg),
      Maximal: result.n * 10,
      Leistung: fmt(result.avg * 10) + " %",
    };
    report = {
      groups,
      rows,
      counts,
      compare,
      result,
      filters: [...form.elements]
        .filter((el) => el.type !== "checkbox" || el.checked)
        .map(
          (el) =>
            el.parentElement.firstChild.textContent.trim() +
            " " +
            (el.type === "checkbox"
              ? el.parentElement.textContent
              : (el.selectedOptions?.[0]?.textContent ?? el.value)),
        )
        .join(" / "),
    };
    $("#results").innerHTML =
      `<section><h2>Analyse · Auswahl</h2><small>Die Auswahl ändert keine gespeicherten Ergebnisse. Zählung innerhalb der Suchfilter.</small>${metrics(counts)}${metrics(compare)}${chart("Ringverteilung der Auswahl", result.bins, true)}</section>` +
      groups
        .map(({ title, g, best, charts, dimensions, points, raw }) => {
          const ids = new Set(points.map((a) => a.id));
          const dots = raw
            .filter((a) => a.point && (ids.has(a.id) || f.ghost))
            .map(
              (a) =>
                `<circle data-hit="${a.id}" cx="${a.point.x}" cy="${a.point.y}" r="${f.heat ? 13 : 4}" fill="${ids.has(a.id) ? "#682aab" : "gray"}" stroke="white" opacity="${ids.has(a.id) ? (f.heat ? 0.18 : 0.95) : 0.32}"/>`,
            )
            .join("");
          const overlay = g
            ? `<g pointer-events="none" stroke="#00604f" stroke-width="2" fill="none">${f.circle ? `<circle cx="${g.x}" cy="${g.y}" r="${g.radius}"/>` : ""}${f.center ? `<path d="M-5 0h10 M0 -5v10 M0 0L${g.x} ${g.y}" stroke-dasharray="3 2"/>` : ""}<path d="M${g.x - 10} ${g.y}h20 M${g.x} ${g.y - 10}v20"/></g>`
            : "";
          return `<section><h2>${esc(title)}</h2>Beste Auswahl je Pfeilzahl<br>${best.join("<br>")}<div class="split"><div>${target(dots + overlay, Math.max(240, g && f.circle ? g.offset + g.radius + 12 : 0))}<small>Punkt antippen zum Ausschließen · Kreuz = Mittelwert</small></div><div><h3>${g?.n || 0} Positionen · Schätzwerte</h3>${metrics(dimensions)}<small>Ohne bekannte Position entfällt der Pfeil nur in der Geometrie.</small></div></div>${multi ? '<div class="grid">' + charts.map(([k, v]) => chart(k, v)).join("") + "</div><small>Chronologisch · geometrische Reihen nur mit Positionen</small>" : ""}</section>`;
        })
        .join("");
    if (!rebuild) return;
    const pick = (id, label) => check(id, label, !excluded.has(id));
    $("#selection").innerHTML =
      "<h2>Einheiten und Pfeile auswählen</h2>" +
      list
        .map(
          (s) =>
            `<section>${pick(s.id, esc(label(s)) + " · " + stats(arrows(s)).total + " Ringe")}<p>${esc(s.note)}</p><div class="scroll"><table><thead><tr><th>Passe</th><th>Pfeile · * korrigiert</th><th>Ringe / Ø</th></tr></thead><tbody>${s.ends.map((e, i) => `<tr><td>${pick(e.id, i + 1)}</td><td><div class="row">${e.arrows.map((a, j) => pick(a.id, "#" + (j + 1) + " " + (value(a) || "M") + (a.manual !== null ? "*" : ""))).join("")}</div></td><td>${stats(e.arrows).total} / ${fmt(stats(e.arrows).avg)}</td><td>${button("Korrigieren", "correct:" + s.id + ":" + i)}</td></tr>`).join("")}</tbody></table></div></section>`,
        )
        .join("");
  }
  form.onchange = () => draw();
  $("#selection").onchange = (e) => {
    if (e.target.checked) excluded.delete(e.target.name);
    else excluded.add(e.target.name);
    draw(false);
  };
  root.onclick = async (e) => {
    const hit = e.target.dataset.hit;
    if (hit) {
      if (excluded.has(hit)) excluded.delete(hit);
      else excluded.add(hit);
      draw();
      return;
    }
    const cmd = e.target.dataset.action;
    if (cmd === "reset") {
      excluded.clear();
      form.reset();
      draw();
    }
    if (cmd === "save") {
      data.filters[key] = { excluded: [...excluded], values: fields(form) };
      persist();
      alert("Filter übernommen.");
    }
    if (cmd === "load") {
      const saved = data.filters[key];
      if (!saved) return alert("Noch kein Filter gespeichert.");
      excluded = new Set(saved.excluded);
      for (const el of form.elements) {
        const v = saved.values[el.name];
        if (el.type === "checkbox") el.checked = !!v;
        else el.value = v ?? "";
      }
      draw();
    }
    if (cmd === "pdf" || cmd === "share") {
      try {
        await pdf(report, fields($("#sections")), cmd === "share");
      } catch (err) {
        alert("PDF-Fehler · " + err.message);
      }
    }
  };
  draw();
}
