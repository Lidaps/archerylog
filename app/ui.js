export const $ = (s) => document.querySelector(s);
export const escape = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
export const number = (v) =>
  v.toLocaleString("de-DE", { maximumFractionDigits: 2 });
export const date = (v) =>
  new Date(v).toLocaleString("de-DE", {
    dateStyle: "short",
    timeStyle: "short",
  });
export const localTime = (v) =>
  new Date(v - new Date(v).getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
export const button = (label, action, style = "") =>
  `<button type="button" class="${style}" data-action="${action}">${label}</button>`;
export const input = (key, label, v = "", type = "text", extra = "") =>
  `<label>${label}<input type="${type}" name="${key}" value="${escape(v)}" ${extra}></label>`;
export const select = (key, label, options, v) =>
  `<label>${label}<select name="${key}">${options
    .map((o) => {
      const [key, text] = Array.isArray(o) ? o : [o, o];
      return `<option value="${escape(key)}" ${String(key) === String(v) ? "selected" : ""}>${escape(text)}</option>`;
    })
    .join("")}</select></label>`;
export const metrics = (data) =>
  '<div class="metrics">' +
  Object.entries(data)
    .map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`)
    .join("") +
  "</div>";
export const fields = (form) => Object.fromEntries(new FormData(form));
export const check = (key, label, on = true) =>
  `<label><input type="checkbox" name="${key}" ${on ? "checked" : ""}> ${label}</label>`;
export function chart(title, values, bars = false) {
  if (!values.length) return "";
  const max = Math.max(1, ...values),
    x = (i) => 30 + (i * 440) / Math.max(1, values.length - 1),
    y = (v) => 128 - (v * 95) / max;
  return `<h3>${title}</h3><svg class="chart" viewBox="0 0 500 162"><path d="M20 128H480" stroke="currentColor"/>${bars ? "" : `<polyline fill="none" stroke="currentColor" stroke-width="3" points="${values.map((v, i) => [x(i), y(v)].join(",")).join(" ")}"/>`}${values.map((v, i) => `<g fill="currentColor" text-anchor="middle" font-size="15">${bars ? `<rect x="${x(i) - 14}" y="${y(v)}" width="28" height="${128 - y(v)}"/>` : `<circle cx="${x(i)}" cy="${y(v)}" r="4"/>`}${i % Math.ceil(values.length / 11) ? "" : `<text x="${x(i)}" y="${y(v) - 9}">${number(v)}</text><text x="${x(i)}" y="151">${bars ? i || "M" : i + 1}</text>`}</g>`).join("")}</svg>`;
}
