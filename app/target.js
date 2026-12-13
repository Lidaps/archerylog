export const face = {
  id: "wa40-v1",
  name: "WA / FITA · 40 cm",
  step: 20,
  colors: ["#ffdf31", "#ef3340", "#00b5e2", "#111111", "#ffffff"],
};
export function score(point, diameter, target = face) {
  if (!point) return 0;
  const edge = Math.hypot(point.x, point.y) - diameter / 2;
  for (let ring = 1; ring <= 10; ring++)
    if (edge <= ring * target.step + 1e-10) return 11 - ring;
  return 0;
}
export const value = (a) => a.manual ?? a.auto;
export function target(content = "", size = 224) {
  return `<svg class="face" viewBox="${-size} ${-size} ${2 * size} ${2 * size}" aria-label="Zielauflage"><g ${content.includes('id="cursor"') ? 'id="rings"' : ""}>${Array.from(
    { length: 10 },
    (_, i) => 10 - i,
  )
    .map(
      (i) =>
        `<circle r="${i * face.step}" fill="${face.colors[Math.floor((i - 1) / 2)]}" stroke="${i === 7 ? "white" : "black"}" stroke-width=".6"/>`,
    )
    .join(
      "",
    )}<circle r="10" stroke="black" stroke-width=".45" fill="none"/></g>${content}</svg>`;
}
export const marker = (p, label, active = false) =>
  `<g transform="translate(${p.x} ${p.y})"><circle r="9" stroke="white" stroke-width="1.5" fill="${active ? "#ba2857" : "#14253c"}"/><text y="4" fill="white" font-size="12" text-anchor="middle">${label}</text></g>`;
