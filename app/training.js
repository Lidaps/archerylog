import { score } from "./target.js";
export const id = () => crypto.randomUUID();
export const end = () => ({ id: id(), arrows: [] });
export const arrows = (s) => s.ends.flatMap((e) => e.arrows);
export const full = (s) => !!s.limit && arrows(s).length >= s.limit;
export function record(s, e, p, index = -1) {
  if (index < 0 && (full(s) || e.arrows.length >= s.count)) return false;
  const a = index < 0 ? { id: id(), history: [] } : e.arrows[index];
  if (index >= 0) a.history.push([Date.now(), a.point, a.auto, a.manual]);
  Object.assign(a, {
    point: p,
    diameter: s.diameter,
    auto: score(p, s.diameter),
    manual: null,
  });
  if (index < 0) e.arrows.push(a);
  return true;
}
export function finish(s, confirmed) {
  if (
    !arrows(s).length ||
    (!confirmed && s.ends.some((e) => e.arrows.length < s.count))
  )
    return false;
  s.ends = s.ends.filter((e) => e.arrows.length);
  s.finished = Date.now();
  return true;
}
export const group = (s) =>
  JSON.stringify([s.person.id, s.distance, s.target, s.bow, s.kind]);
