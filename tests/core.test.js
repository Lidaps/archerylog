import test from "node:test";
import assert from "node:assert/strict";
import { score, value } from "../app/target.js";
import { coordinates } from "../app/input.js";
import { id, end, record, finish, arrows, group } from "../app/training.js";
import { geometry, stats, filtered } from "../app/stats.js";
import { empty } from "../app/settings.js";
import { validate, restore } from "../app/transfer.js";
function fixture(count = 3) {
  const data = empty();
  const item = (name) => ({ id: id(), name, archived: false, note: "" });
  const s = {
    ...item("Test"),
    ...data.settings,
    person: item("Test"),
    place: item("Halle"),
    start: 100,
    modified: 110,
    finished: 0,
    count,
    limit: 0,
    ends: [end()],
    kind: "Training",
  };
  data.sessions.push(s);
  data.people.push(s.person);
  data.places.push(s.place);
  return { data, s, e: s.ends[0] };
}
test("Blankbogen · Innenzehn, Grenzen, Schaft und M", () => {
  for (let i = 1; i <= 10; i++)
    for (const d of [0, 4, 6.5]) {
      const x = 20 * i + d / 2;
      assert.equal(score({ x, y: 0 }, d), 11 - i);
      assert.equal(score({ x: 0.6 * x, y: 0.8 * x }, d), 11 - i);
      assert.equal(score({ x: x + 0.0001, y: 0 }, d), 10 - i);
      assert.equal(score({ x: x - 0.0001, y: 0 }, d), 11 - i);
    }
  assert.equal(score({ x: 15, y: 0 }, 6), 10);
  assert.equal(score(null, 6), 0);
});
test("Eingabefläche in verschiedenen Größen", () => {
  for (const width of [320, 768, 1024])
    assert.deepEqual(
      coordinates(30 + width * 0.75, 20 + width / 4, {
        left: 30,
        top: 20,
        width,
        height: width,
      }),
      { x: 112, y: -112 },
    );
});
for (const count of [3, 6])
  test(count + " Pfeile, Limit und Abschluss", () => {
    const { s, e } = fixture(count);
    assert.equal(finish(s, true), false);
    for (let i = 0; i < count; i++) assert.ok(record(s, e, null));
    assert.equal(record(s, e, null), false);
    s.limit = count + 1;
    s.ends.push(end());
    record(s, s.ends[1], null);
    assert.equal(record(s, s.ends[1], null), false);
    assert.equal(finish(s, false), false);
    assert.ok(finish(s, true));
  });
test("Korrektur, Neupositionierung, gewichtete Mittelwerte", () => {
  const { s, e } = fixture();
  record(s, e, { x: 0, y: 0 });
  const a = e.arrows[0];
  a.manual = 0;
  assert.equal(value(a), 0);
  assert.equal(a.auto, 10);
  record(s, e, { x: 30, y: 0 }, 0);
  assert.equal(value(a), 9);
  assert.equal(a.history[0][3], 0);
  s.ends.push(end());
  record(s, s.ends[1], null);
  record(s, s.ends[1], null);
  assert.equal(stats(arrows(s)).avg, 3);
  assert.equal(geometry(arrows(s)).n, 1);
});
test("Statistik und Geometrie · leere Daten und 6-8-10-Dreieck", () => {
  assert.equal(stats([]).avg, 0);
  assert.equal(geometry([]), null);
  const g = geometry([
    { point: { x: 0, y: 0 } },
    { point: { x: 6, y: 8 } },
    { point: null },
  ]);
  assert.deepEqual(g, {
    x: 3,
    y: 4,
    n: 2,
    width: 6,
    height: 8,
    span: 10,
    mean: 5,
    sx: 3,
    sy: 4,
    radius: 5,
    offset: 5,
  });
});
test("Ausschlüsse auf drei Ebenen lassen Original unverändert", () => {
  const { s, e } = fixture();
  record(s, e, null);
  for (const k of [s.id, e.id, e.arrows[0].id])
    assert.equal(arrows(filtered(s, new Set([k]))).length, 0);
  assert.equal(arrows(s).length, 1);
  assert.notEqual(group(s), group({ ...s, distance: 20 }));
});
test("JSON-Rundlauf, Duplikate, beschädigte Daten, Abbruch", () => {
  const { s, e, data } = fixture();
  record(s, e, { x: 0, y: 0 });
  const copy = JSON.parse(JSON.stringify(data));
  assert.deepEqual(validate(copy), data);
  assert.deepEqual(
    restore(data, copy, false, () => true),
    data,
  );
  assert.equal(
    restore(empty(), copy, true, () => false),
    null,
  );
  assert.deepEqual(
    restore(empty(), copy, true, () => true),
    data,
  );
  for (const change of [
    (d) => d.people.pop(),
    (d) => (d.sessions[0].ends[0].arrows[0].auto = 5),
    (d) => d.sessions.push(s),
    (d) => (d.targets[0].step = 30),
    (d) => (d.sessions[0].id = "<script>"),
  ]) {
    const broken = structuredClone(copy);
    change(broken);
    assert.throws(() => restore(data, broken, false, () => true));
  }
  assert.deepEqual(data, copy);
});
