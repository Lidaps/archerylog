import { value } from "./target.js";
export function stats(list) {
  const bins = Array(11).fill(0);
  let total = 0;
  for (const a of list) {
    bins[value(a)]++;
    total += value(a);
  }
  return { bins, total, n: list.length, avg: total / (list.length || 1) };
}
export function geometry(list) {
  const points = list.map((a) => a.point).filter(Boolean),
    n = points.length;
  if (!n) return null;
  const mean = (f) => points.reduce((sum, p) => sum + f(p), 0) / n;
  const x = mean((p) => p.x),
    y = mean((p) => p.y);
  const spread = (k) =>
    points.reduce((v, p) => Math.max(v, p[k]), -Infinity) -
    points.reduce((v, p) => Math.min(v, p[k]), Infinity);
  const radial = (p) => Math.hypot(p.x - x, p.y - y);
  let max = 0,
    radius = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    radius = Math.max(radius, radial(a));
    for (let j = 0; j < i; j++) {
      const b = points[j];
      max = Math.max(max, (a.x - b.x) ** 2 + (a.y - b.y) ** 2);
    }
  }
  return {
    n,
    x,
    y,
    width: spread("x"),
    height: spread("y"),
    span: Math.sqrt(max),
    mean: mean(radial),
    sx: Math.sqrt(mean((p) => (p.x - x) ** 2)),
    sy: Math.sqrt(mean((p) => (p.y - y) ** 2)),
    radius,
    offset: Math.hypot(x, y),
  };
}
export function filtered(s, excluded) {
  return {
    ...s,
    ends: s.ends.map((e) => ({
      ...e,
      arrows:
        excluded.has(s.id) || excluded.has(e.id)
          ? []
          : e.arrows.filter((a) => !excluded.has(a.id)),
    })),
  };
}
