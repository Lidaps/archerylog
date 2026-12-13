import { face } from "./target.js";
export const defaults = {
  theme: "System",
  bow: "Blankbogen",
  distance: 18,
  count: 3,
  diameter: 6,
  target: face.id,
  display: "Kreis",
};
export const empty = () => ({
  version: 2,
  people: [],
  places: [],
  sessions: [],
  filters: {},
  settings: { ...defaults },
  targets: [face],
  backup: 0,
});
