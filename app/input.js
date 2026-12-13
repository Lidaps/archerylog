export function coordinates(x, y, box) {
  return {
    x: 448 * ((x - box.left) / box.width - 0.5),
    y: 448 * ((y - box.top) / box.height - 0.5),
  };
}
export function attach(svg, preview, commit) {
  let pointer = null;
  function cancel() {
    pointer = null;
    if (svg.isConnected) preview(null);
  }
  function position(e) {
    const p = coordinates(e.clientX, e.clientY, svg.getBoundingClientRect());
    return Math.max(Math.abs(p.x), Math.abs(p.y)) <= 224 ? p : null;
  }
  svg.onpointerdown = (e) => {
    if (!e.isPrimary || pointer !== null || e.button !== 0) {
      cancel();
      return;
    }
    svg.setPointerCapture(e.pointerId);
    pointer = e.pointerId;
    preview(position(e));
  };
  svg.onpointermove = (e) => {
    if (pointer === e.pointerId) preview(position(e));
  };
  svg.onpointerup = (e) => {
    if (pointer === e.pointerId) {
      const p = position(e);
      cancel();
      if (p) commit(p);
    }
  };
  svg.onlostpointercapture = svg.onpointercancel = (e) => {
    if (e.pointerId === pointer) cancel();
  };
  window.onblur = cancel;
}
