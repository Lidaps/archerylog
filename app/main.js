import {
  $,
  escape as esc,
  button as btn,
  input,
  select,
  number as fmt,
  date,
  localTime,
  metrics,
  fields,
  chart,
} from "./ui.js";
import { target, face, score, value, marker } from "./target.js";
import { id, end, record, arrows, finish, full, group } from "./training.js";
import { stats } from "./stats.js";
import { attach } from "./input.js";
import { open, save } from "./db.js";
import { analysis } from "./analysis.js";
import { backup, restore, csv } from "./transfer.js";
const pages = [
  "Startseite",
  "Neues Schießen",
  "Schießbuch",
  "Statistik",
  "Stammdaten",
  "Einstellungen",
];
const main = $("main"),
  system = matchMedia("(prefers-color-scheme: dark)");
let data,
  page = 0,
  current,
  index = 0,
  selected = -1,
  undo = [],
  pending = 0,
  failed = false;
const recent = () =>
  [...data.sessions].reverse().sort((a, b) => b.start - a.start);
const completed = () => recent().filter((s) => s.finished && !s.archived);
const description = (s) =>
  esc(
    s.person.name +
      " · " +
      s.place.name +
      " · " +
      s.distance +
      " m · " +
      s.bow +
      " · " +
      s.kind,
  );
const submit = (text) => `<p></p><button class="primary">${text}</button>`;
const toggle = (v) => (v ? "Wiederherstellen" : "Archivieren");
function theme() {
  document.documentElement.classList.toggle(
    "dark",
    data.settings.theme === "Dunkel" ||
      (data.settings.theme === "System" && system.matches),
  );
}
system.onchange = theme;
function persist() {
  pending++;
  save(data)
    .catch((e) => {
      failed = true;
      $("#error").innerHTML =
        "Speichern fehlgeschlagen. " +
        esc(e.message) +
        " Freien Speicher prüfen. " +
        btn("Arbeitsstand sichern", "backup") +
        " Danach neu laden.";
    })
    .finally(() => pending--);
}
window.onbeforeunload = (e) => {
  if (pending || failed) {
    e.preventDefault();
    e.returnValue = true;
  }
};
function render(html) {
  theme();
  $("nav").innerHTML = pages
    .map((p, i) => btn(p, "page:" + i, i === page ? "on" : ""))
    .join("");
  main.innerHTML = html;
}
function go(n) {
  page = Number(n);
  current = null;
  undo = [];
  selected = -1;
  window.scrollTo(0, 0);
  [home, setup, book, statistics, master, settings][page]();
}
function home() {
  const list = completed(),
    s = list[0],
    running = recent().filter((s) => !s.finished);
  const comparable = list.filter(
    (t) => group(t) === group(s) && arrows(t).length === arrows(s).length,
  );
  render(`<section class="hero"><h1>${s ? "Dein Schießbuch" : "Willkommen bei ArcheryLog"}</h1><p>${s ? "Deine Ergebnisse auf einen Blick." : "Lege zuerst Schütze und Schießort an. Deine Einträge bleiben in diesem Browser."}</p>${btn("＋ Neues Schießen", "page:1", "primary")} ${!data.people.length || !data.places.length ? btn("Stammdaten anlegen", "page:4", "primary") : ""}</section>
 ${running.map((t) => `<section><h2>Offenes Schießen · ${date(t.start)}</h2>${description(t)}<p>${arrows(t).length} Pfeile</p>${btn("Fortsetzen", "open:" + t.id, "primary")}</section>`).join("")}
 ${
   s
     ? `<section><h2>Zuletzt · ${date(s.start)}</h2>${description(s)}${summary(arrows(s))}Bestleistung bei gleicher Pfeilzahl und Disziplin · <b>${Math.max(...comparable.map((t) => stats(arrows(t)).total))} Ringe</b><p></p>${btn("Auswertung öffnen", "open:" + s.id)}</section><section>${chart(
         "Letzte Einheiten · Ø Ringe je Pfeil",
         list
           .slice(0, 10)
           .reverse()
           .map((t) => stats(arrows(t)).avg),
       )}</section>`
     : ""
 }
 ${data.sessions.length && Date.now() - data.backup > 14 * 86400000 ? btn("Zeit für ein JSON-Backup", "backup") : ""}`);
}
function master(key, entry) {
  render(
    '<h1>Stammdaten</h1><div class="grid">' +
      ["people", "places"]
        .map((k) => {
          const item = key === k ? entry : {},
            place = k === "places";
          return `<section><h2>${place ? "Schießorte" : "Schützen"}</h2><form id="${k}">${input("name", place ? "Bezeichnung" : "Name", item.name, "text", 'required pattern=".*\\S.*"')}${place ? input("location", "Ortsangabe", item.location) : ""}${input("note", "Bemerkung", item.note)}${submit(item.id ? "Änderung speichern" : "Anlegen")}</form>${data[k].map((a) => `<hr><b>${esc(a.name)}</b> ${a.archived ? "· Archiv" : ""}<p>${esc(a.location)} ${esc(a.note)}</p>${btn("Bearbeiten", "edit:" + k + ":" + a.id)} ${btn(toggle(a.archived), "archive:" + k + ":" + a.id)}`).join("")}</section>`;
        })
        .join("") +
      "</div>",
  );
  for (const k of ["people", "places"])
    $("#" + k).onsubmit = (e) => {
      e.preventDefault();
      const a = fields(e.target);
      a.name = a.name.trim();
      if (k === key) Object.assign(entry, a);
      else data[k].push({ ...a, id: id(), archived: false });
      persist();
      master();
    };
}
function options(v) {
  return (
    input("bow", "Bogenart", v.bow, "text", 'required pattern=".*\\S.*"') +
    input(
      "distance",
      "Entfernung (m)",
      v.distance,
      "number",
      'min="0.1" max="10000" step="0.1" required',
    ) +
    select("target", "Zielauflage", [[face.id, face.name]], v.target) +
    select("count", "Pfeile pro Passe", [3, 6], v.count) +
    input(
      "diameter",
      "Schaftdurchmesser (mm)",
      v.diameter,
      "number",
      'min="0.01" max="20" step=".01" required',
    )
  );
}
function config(form) {
  const obj = fields(form);
  for (const k of ["distance", "count", "limit", "diameter"])
    if (k in obj) obj[k] = Number(obj[k]);
  return obj;
}
function setup(edit = false) {
  const v = edit ? current : (data.sessions.at(-1) ?? data.settings);
  function choices(k, old) {
    const list = data[k].filter((a) => !a.archived);
    if (edit)
      return [
        [old.id, old.name + " (bisher)"],
        ...list.filter((a) => a.id !== old.id).map((a) => [a.id, a.name]),
      ];
    return list.map((a) => [a.id, a.name]);
  }
  const people = choices("people", v.person),
    places = choices("places", v.place);
  if (!people.length || !places.length)
    return render(
      "<h1>Neues Schießen</h1><section><p>Bitte zuerst einen aktiven Schützen und einen Schießort anlegen.</p>" +
        btn("Stammdaten öffnen", "page:4", "primary") +
        "</section>",
    );
  render(
    `<h1>${edit ? "Einheit bearbeiten" : "Neues Schießen"}</h1><section><form><div class="grid">${select("person", "Schütze", people, v.person?.id)}${select("place", "Schießort", places, v.place?.id)}${input("time", "Beginn", localTime(edit ? v.start : Date.now()), "datetime-local", "required")}${select("kind", "Art", ["Training", "Wettkampf"], v.kind)}${edit ? input("bow", "Bogenart", v.bow, "text", 'required pattern=".*\\S.*"') + input("distance", "Entfernung (m)", v.distance, "number", 'required min=".1" max="10000" step=".1"') : options(v) + input("limit", "Pfeillimit · leer für unbegrenzt", v.limit || "", "number", 'min="1" max="9007199254740991"')}</div>${input("note", "Bemerkungen", edit ? v.note : "")}${submit(edit ? "Speichern" : "Schießen starten")} ${edit ? btn("Zurück", "show") : btn("Standardwerte einsetzen", "defaults")}</form></section>`,
  );
  $("form").onsubmit = (e) => {
    e.preventDefault();
    const obj = config(e.target);
    obj.start = new Date(obj.time).getTime();
    delete obj.time;
    if (
      !Number.isFinite(obj.start) ||
      obj.start > ((edit && v.finished) || Date.now())
    )
      return alert("Beginn prüfen.");
    for (const [k, list] of [
      ["person", "people"],
      ["place", "places"],
    ])
      obj[k] = structuredClone(
        edit && v[k].id === obj[k]
          ? v[k]
          : data[list].find((a) => a.id === obj[k]),
      );
    if (edit) Object.assign(current, obj);
    else {
      current = {
        ...obj,
        id: id(),
        ends: [end()],
        finished: 0,
        archived: false,
      };
      data.sessions.push(current);
      index = 0;
      scrollTo(0, 0);
    }
    changed();
    show();
  };
}
function changed() {
  current.modified = Date.now();
  persist();
}
function show() {
  selected = -1;
  undo = [];
  if (current.finished) report();
  else live();
}
function summary(list) {
  const a = stats(list);
  return metrics({
    Ringe: a.total + " / " + a.n * 10,
    Pfeile: a.n,
    "Ø Ringe": fmt(a.avg),
    Leistung: fmt(a.avg * 10) + " %",
  });
}
function magnifier(p, diameter) {
  // Ein zweites SVG zeigt den Ausschnitt oberhalb oder unterhalb des Fingers.
  const x = Math.max(-172, Math.min(172, p.x)),
    y = p.y < -92 ? p.y + 112 : p.y - 112;
  return (
    `<svg x="${x - 49}" y="${y - 49}" width="98" height="98" viewBox="${p.x - 21} ${p.y - 21} 42 42">
 <rect x="${p.x - 21}" y="${p.y - 21}" width="42" height="42" fill="#ddd" stroke="#14253c" stroke-width="2"/>
 <use href="#rings"/>
 <path d="M${p.x - 16} ${p.y}h32 M${p.x} ${p.y - 16}v32" stroke="#bb2562" stroke-width=".8"/>
 <circle cx="${p.x}" cy="${p.y}" r="${diameter / 2}" fill="none" stroke="#bb2562"/>
 </svg>` + marker({ x: x + 37, y: y - 37 }, score(p, diameter) || "M", true)
  );
}
function live() {
  const s = current,
    e = s.ends[index],
    list = e.arrows,
    a = list[selected],
    all = arrows(s),
    locked = full(s) || list.length === s.count;
  render(`<div class="row"><h2>Passe ${index + 1} · ${list.length}/${s.count}</h2>${select(
    "end",
    "Passe wählen",
    s.ends.map((_, i) => [i, i + 1]),
    index,
  )} <b>${stats(list).total} Ringe</b></div>
 <div class="split"><div>${target(list.map((p, i) => (p.point ? marker(p.point, i + 1, i === selected) : "")).join("") + '<g id="cursor"></g>').replace("<svg", '<svg id="pad"')}</div>
 <div><div class="row">${list.map((p, i) => btn("#" + (i + 1) + " · " + (value(p) || "M") + (p.manual !== null ? " *" : ""), "pick:" + i, i === selected ? "on" : "")).join("")}</div>
 ${list.some((p, i) => p.point && list.some((q, j) => i !== j && q.point && Math.hypot(p.point.x - q.point.x, p.point.y - q.point.y) < 18)) ? "<small>Überlappung · Pfeil über Nummer auswählen</small>" : ""}
 <p>${a ? "Pfeil " + (selected + 1) + " ausgewählt. Auf der Auflage neu positionieren." : locked ? "Passe gesperrt. Zum Korrigieren Nummer wählen." : "Auf der Auflage ziehen und loslassen."}</p>
 <div class="row">${a ? select("manual", "Wertung · automatisch " + (a.auto || "M"), [["", "Automatisch"], [0, "M"], ...Array.from({ length: 10 }, (_, i) => i + 1)], a.manual ?? "") + btn("Entfernen", "remove") + btn("Abwählen", "pick:-1") : locked ? "" : btn("M · Fehlschuss", "miss")}${undo.length ? btn("Rückgängig", "undo") : ""}</div>
 ${a?.history.length ? "<details><summary>Korrekturverlauf</summary>" + a.history.map(([time, , auto, manual]) => date(time) + " · zuvor " + auto + " / manuell " + (manual ?? "–")).join("<br>") + "</details>" : ""}
 <div class="row">${!s.finished && !full(s) && list.length === s.count && index === s.ends.length - 1 ? btn("Nächste Passe", "next", "primary") : ""}${s.finished ? btn("Zur Auswertung", "show", "primary") : btn(full(s) ? "Limit erreicht · Abschließen" : "Beenden", "finish", "primary")} ${btn("Angaben", "meta")} ${!s.finished && all.length ? btn("Zwischenanalyse", "interim") : ""}</div>
 ${s.limit ? '<progress max="' + s.limit + '" value="' + all.length + '"></progress> ' + all.length + " / " + s.limit : ""}${summary(all)}<small>${description(s)} · ${face.name}</small></div></div>`);
  $("[name=end]").onchange = (ev) => {
    index = +ev.target.value;
    selected = -1;
    live();
  };
  if (a)
    $("[name=manual]").onchange = (ev) =>
      mutate(() => {
        a.history.push([Date.now(), a.point, a.auto, a.manual]);
        a.manual = ev.target.value === "" ? null : +ev.target.value;
      });
  if (!locked || a)
    attach(
      $("#pad"),
      (p) => {
        $("#cursor").innerHTML = p
          ? marker(p, "+", true) +
            magnifier(p, s.diameter) +
            `<path stroke="#bd2451" stroke-width="2" d="M${p.x - 31} ${p.y}h62 M${p.x} ${p.y - 31}v62"/>`
          : "";
      },
      (p) => mutate(() => record(s, e, p, selected)),
    );
}
function mutate(fn) {
  if (undo.length >= 20) undo.shift();
  undo.push([index, structuredClone(current.ends)]);
  fn();
  selected = -1;
  changed();
  live();
}
function book() {
  render(
    '<h1>Schießbuch</h1><form class="grid">' +
      input("q", "Suche") +
      select("status", "Anzeige", [
        "Aktiv",
        "Archiv",
        "Alle",
        "Offen",
        "Training",
        "Wettkampf",
      ]) +
      select("sort", "Reihenfolge", ["Neueste", "Älteste", "Ringzahl"]) +
      '</form><div id="results"></div>',
  );
  function update() {
    const { q, status, sort } = fields($("form"));
    const list = recent().filter(
      (s) =>
        (status === "Alle" ||
          (status === "Archiv"
            ? s.archived
            : !s.archived &&
              (status === "Aktiv" ||
                status === s.kind ||
                (status === "Offen" && !s.finished)))) &&
        [s.person.name, s.place.name, s.note, s.bow, date(s.start), s.distance]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
    if (sort === "Älteste") list.reverse();
    if (sort === "Ringzahl")
      list.sort((a, b) => stats(arrows(b)).total - stats(arrows(a)).total);
    $("#results").innerHTML =
      list
        .map(
          (s) =>
            `<section><h2>${date(s.start)} · ${stats(arrows(s)).total} Ringe ${s.finished ? "" : "· offen"}</h2>${description(s)}<p>${esc(s.note)}</p><small>Bearbeitet · ${date(s.modified)}</small><div class="row">${btn(s.finished ? "Öffnen" : "Fortsetzen", "open:" + s.id, "primary")}${btn(toggle(s.archived), "archive:sessions:" + s.id)}${btn("JSON", "single:" + s.id)}${btn("Löschen", "delete:" + s.id)}</div></section>`,
        )
        .join("") || "<section>Keine passenden Einträge</section>";
  }
  $("form").oninput = update;
  $("form").onsubmit = (e) => e.preventDefault();
  update();
}
function report() {
  const s = current,
    ends = s.ends.map((e) => stats(e.arrows)),
    rank = ends.map((e, i) => ({ ...e, i })).sort((a, b) => b.avg - a.avg),
    bins = stats(arrows(s)).bins;
  const label = (a) =>
    "#" + (a.i + 1) + " · " + a.total + " (Ø " + fmt(a.avg) + ")";
  render(
    `<h1>${date(s.start)}</h1>${description(s)} · ${face.name}<p>${esc(s.note)}</p>${btn("Angaben bearbeiten", "meta")} ${btn("Einheit als JSON", "single:" + s.id)}<section>${summary(arrows(s))}${metrics({ Dauer: Math.round((s.finished - s.start) / 60000) + " min", Passen: ends.length, "Beste Passe": label(rank[0]), "Schlechteste Passe": label(rank.at(-1)), Zehner: bins[10], Neuner: bins[9], Fehlschüsse: bins[0] })}${chart(
      "Ø pro Passe",
      ends.map((e) => e.avg),
    )}${chart("Ringverteilung", bins, true)}</section><div id="analysis"></div>`,
  );
  analysis([s], data, persist);
}
function statistics() {
  render('<h1>Statistik</h1><div id="analysis"></div>');
  analysis(
    recent().filter((s) => s.finished),
    data,
    persist,
    true,
  );
}
function settings() {
  const v = data.settings;
  render(`<h1>Einstellungen</h1><section><form><div class="grid">${select("theme", "Darstellung", ["System", "Hell", "Dunkel"], v.theme)}${options(v)}${select("display", "Analyse", ["Kreis", "Punkte", "Heatmap"], v.display)}</div>${submit("Standards speichern")}</form></section>
 <section><h2>Datensicherung</h2>Letztes Backup erzeugt · ${data.backup ? date(data.backup) : "noch keines"}<div class="row">${btn("JSON-Backup", "backup", "primary")}${btn("CSV", "csv")}${btn("Speicher anfragen", "storage")}</div>${select("mode", "JSON-Import", ["Zusammenführen", "Vollständig ersetzen"])}<input type="file" accept=".json" id="file"><p>Gleiche IDs bleiben beim Zusammenführen lokal erhalten. Ersetzen überschreibt alle Daten.</p></section>
 <details><summary>Installation · ArcheryLog 1.0</summary>iPhone und iPad · Safari → Teilen → Zum Home-Bildschirm. Android · Chrome → Menü → App installieren. Desktop · Installationssymbol. Vor dem Offlinebetrieb auf die Bestätigung warten. Browserdaten können gelöscht werden. Regelmäßig JSON extern sichern.</details><p id="offline"></p>${help}`);
  navigator.serviceWorker?.ready.then(() => {
    if ($("#offline")) $("#offline").textContent = "Offline-Cache bereit";
  });
  $("form").onsubmit = (e) => {
    e.preventDefault();
    data.settings = config(e.target);
    persist();
    settings();
  };
  $("#file").onchange = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      const next = restore(
        data,
        JSON.parse(await file.text()),
        $("[name=mode]").value !== "Zusammenführen",
      );
      if (next) {
        data = next;
        persist();
        settings();
      }
    } catch (err) {
      alert("Import abgelehnt. " + err.message);
    }
  };
}
const help =
  "<details><summary>Hilfe zu Kennzahlen</summary>Ø = Ringzahl geteilt durch alle gewerteten Pfeile einschließlich M. Leistung = Anteil an möglichen Ringen. Passen werden nach Ø verglichen. Der Treffermittelpunkt ist der Mittelwert beider Achsen. Abweichung ist dessen Entfernung zur Mitte. Streuung ist die Spannweite pro Achse. Gruppengröße ist der größte Abstand zweier Punkte. Radius und mittlerer Abstand beziehen sich auf den Treffermittelpunkt. σ ist die Wurzel der mittleren quadratischen Achsenabweichung aller Punkte. Positionen sind Schätzungen.</details>";
document.onclick = async (ev) => {
  const action = ev.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  const [cmd, k, key] = action.split(":"),
    s = current,
    e = s?.ends[index];
  const find = (key) => data.sessions.find((a) => a.id === key);
  switch (cmd) {
    case "page":
      go(k);
      break;
    case "edit":
      master(
        k,
        data[k].find((a) => a.id === key),
      );
      break;
    case "archive": {
      const item = data[k].find((a) => a.id === key);
      item.archived = !item.archived;
      persist();
      go(page);
      break;
    }
    case "defaults":
      for (const [k, v] of Object.entries(data.settings))
        if ($("form").elements[k]) $("form").elements[k].value = v;
      break;
    case "interim":
      render(
        btn("Zurück zur Passe", "show", "primary") +
          '<div id="analysis"></div>',
      );
      analysis([s], data, persist);
      scrollTo(0, 0);
      break;
    case "correct":
      current = find(k);
      index = +key;
      selected = -1;
      undo = [];
      live();
      scrollTo(0, 0);
      break;
    case "open":
      current = find(k);
      index = current.ends.length - 1;
      show();
      scrollTo(0, 0);
      break;
    case "show":
      show();
      break;
    case "meta":
      setup(true);
      break;
    case "pick":
      selected = +k;
      live();
      break;
    case "miss":
      mutate(() => record(s, e, null, selected));
      break;
    case "remove":
      if (arrows(s).length === 1 && s.finished)
        return alert("Letzter Pfeil. Bitte korrigieren.");
      mutate(() => {
        e.arrows.splice(selected, 1);
        if (s.finished && !e.arrows.length) {
          s.ends.splice(index, 1);
          index = Math.min(index, s.ends.length - 1);
        }
      });
      break;
    case "undo":
      [index, s.ends] = undo.pop();
      selected = -1;
      changed();
      live();
      break;
    case "next":
      mutate(() => {
        s.ends.push(end());
        index++;
      });
      break;
    case "finish":
      if (!arrows(s).length) return alert("Noch kein Pfeil erfasst.");
      if (
        confirm(
          s.ends.some((e) => e.arrows.length < s.count)
            ? "Unvollständige Passen speichern und abschließen? Leere Passen entfallen."
            : "Schießen abschließen?",
        ) &&
        finish(s, true)
      ) {
        changed();
        show();
        scrollTo(0, 0);
      }
      break;
    case "delete":
      if (confirm("Einheit endgültig löschen?")) {
        delete data.filters[k];
        data.sessions = data.sessions.filter((a) => a.id !== k);
        persist();
        book();
      }
      break;
    case "single":
      backup(data, find(k));
      break;
    case "backup":
      backup(data);
      data.backup = Date.now();
      persist();
      if (page === 5) settings();
      break;
    case "csv":
      csv(data);
      break;
    case "storage":
      alert(
        (await navigator.storage?.persist?.())
          ? "Dauerhafter Speicher gewährt."
          : "Keine Zusage. Regelmäßig sichern.",
      );
      break;
    case "update":
      if (!pending && !failed) registration.waiting?.postMessage("activate");
      else alert("Speichervorgang prüfen.");
      break;
  }
};
let registration;
try {
  data = await open();
  go(0);
} catch (e) {
  main.textContent = "Datenbank nicht verfügbar. " + e.message;
}
if ("serviceWorker" in navigator) {
  const controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.oncontrollerchange = () => {
    if (controlled && !failed && !pending) location.reload();
  };
  registration = await navigator.serviceWorker.register("./sw.js");
  function notify() {
    if (registration.waiting && controlled)
      $("#update").innerHTML = btn("Update bereit · jetzt neu laden", "update");
  }
  notify();
  registration.onupdatefound = () =>
    (registration.installing.onstatechange = notify);
}
