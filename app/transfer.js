import { face, score, value } from "./target.js";
import { arrows } from "./training.js";
function download(name, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = "ArcheryLog-" + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function backup(data, s) {
  const obj = s
    ? {
        ...data,
        single: true,
        sessions: [s],
        filters: {},
        people: [s.person],
        places: [s.place],
      }
    : { ...data, backup: Date.now() };
  download(
    s ? "Einheit.json" : "Backup.json",
    JSON.stringify(obj),
    "application/json",
  );
}
export function csv(data) {
  const rows = [
    [
      "ID",
      "Datum",
      "Schütze",
      "Ort",
      "Art",
      "Bogen",
      "Distanz",
      "Auflage",
      "Passe",
      "Nr",
      "X mm",
      "Y mm",
      "Durchmesser",
      "Automatisch",
      "Manuell",
      "Ringe",
      "Notiz",
    ],
  ];
  for (const s of data.sessions)
    s.ends.forEach((e, i) =>
      e.arrows.forEach((a, j) =>
        rows.push([
          s.id,
          new Date(s.start).toISOString(),
          s.person.name,
          s.place.name,
          s.kind,
          s.bow,
          s.distance,
          s.target,
          i + 1,
          j + 1,
          a.point?.x,
          a.point?.y,
          a.diameter,
          a.auto,
          a.manual,
          value(a),
          s.note,
        ]),
      ),
    );
  download(
    "Pfeile.csv",
    "\ufeff" +
      rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                (typeof v === "string" && /^\s*[=+@-]/.test(v) ? "'" : "") +
                String(v ?? "").replaceAll('"', '""') +
                '"',
            )
            .join(";"),
        )
        .join("\r\n"),
    "text/csv",
  );
}
const uuid = (v) =>
  typeof v === "string" &&
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const validTime = (v) => Number.isSafeInteger(v) && Math.abs(v) < 8.64e15;
const text = (v) => typeof v === "string";
function requireValid(condition) {
  if (!condition)
    throw Error("Ungültiges Datenformat oder beschädigte Verknüpfung.");
}
function config(v) {
  requireValid(
    [3, 6].includes(v.count) &&
      v.target === face.id &&
      Number.isFinite(v.distance) &&
      v.distance >= 0.1 &&
      v.distance <= 10000 &&
      Number.isFinite(v.diameter) &&
      v.diameter >= 0.01 &&
      v.diameter <= 20 &&
      text(v.bow) &&
      v.bow.trim(),
  );
}
function master(a) {
  requireValid(
    uuid(a.id) &&
      text(a.name) &&
      a.name.trim() &&
      text(a.note) &&
      typeof a.archived === "boolean" &&
      (a.location === undefined || text(a.location)),
  );
}
export function validate(data) {
  requireValid(
    data.version === 2 &&
      JSON.stringify(data.targets) === JSON.stringify([face]) &&
      validTime(data.backup),
  );
  const v = data.settings;
  config(v);
  requireValid(
    ["Hell", "Dunkel", "System"].includes(v.theme) &&
      ["Kreis", "Punkte", "Heatmap"].includes(v.display),
  );
  const ids = new Set();
  function unique(a) {
    requireValid(uuid(a.id) && !ids.has(a.id));
    ids.add(a.id);
  }
  for (const k of ["people", "places", "sessions"])
    requireValid(Array.isArray(data[k]));
  for (const item of [...data.people, ...data.places]) {
    master(item);
    unique(item);
  }
  for (const s of data.sessions) {
    unique(s);
    config(s);
    master(s.person);
    master(s.place);
    requireValid(
      data.people.some((p) => p.id === s.person.id) &&
        data.places.some((p) => p.id === s.place.id) &&
        text(s.note) &&
        ["Wettkampf", "Training"].includes(s.kind) &&
        typeof s.archived === "boolean" &&
        [s.modified, s.start, s.finished].every(validTime) &&
        (!s.finished || s.start <= s.finished) &&
        Number.isSafeInteger(s.limit) &&
        s.limit >= 0 &&
        Array.isArray(s.ends) &&
        s.ends.length,
    );
    for (const e of s.ends) {
      unique(e);
      requireValid(Array.isArray(e.arrows) && e.arrows.length <= s.count);
      for (const a of e.arrows) {
        unique(a);
        function verify(p, auto, manual) {
          requireValid(
            (p === null ||
              [p.x, p.y].every(
                (n) => Number.isFinite(n) && Math.abs(n) <= 224,
              )) &&
              score(p, s.diameter) === auto &&
              (manual === null ||
                (Number.isInteger(manual) && manual >= 0 && manual <= 10)),
          );
        }
        requireValid(a.diameter === s.diameter && Array.isArray(a.history));
        verify(a.point, a.auto, a.manual);
        for (const row of a.history) {
          requireValid(
            Array.isArray(row) && row.length === 4 && validTime(row[0]),
          );
          verify(...row.slice(1));
        }
      }
    }
    requireValid(
      (!s.finished || arrows(s).length) &&
        (!s.limit || arrows(s).length <= s.limit),
    );
  }
  requireValid(data.filters?.constructor === Object);
  for (const [key, f] of Object.entries(data.filters))
    requireValid(
      (key === "all" || uuid(key)) &&
        Array.isArray(f.excluded) &&
        f.excluded.every(uuid) &&
        f.values?.constructor === Object &&
        Object.values(f.values).every(text),
    );
  return data;
}
export function restore(current, incoming, replace, ask = confirm) {
  validate(incoming);
  if (replace) {
    requireValid(!incoming.single);
    return ask("Alle lokalen Daten unwiderruflich ersetzen?") ? incoming : null;
  }
  const next = structuredClone(current);
  let skipped = 0;
  for (const k of ["people", "places", "sessions"]) {
    const ids = new Set(next[k].map((a) => a.id));
    for (const item of incoming[k])
      if (ids.has(item.id)) skipped++;
      else next[k].push(item);
  }
  next.filters = { ...incoming.filters, ...next.filters };
  validate(next);
  return ask(
    "Zusammenführen? " +
      skipped +
      " vorhandene Datensätze werden übersprungen.",
  )
    ? next
    : null;
}
