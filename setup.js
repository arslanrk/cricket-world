export function positioning(points, aspect) {
  const visible = (i) => points?.[i]?.visibility > 0.45;
  if (!visible(11) || !visible(12)) return "Stand inside the frame";
  const a = points[11],
    b = points[12],
    centre = (a.x + b.x) / 2;
  // The camera preview is mirrored, while pose coordinates are not.
  if (centre > 0.595) return "Move right →";
  if (centre < 0.405) return "← Move left";
  const width = Math.abs(a.x - b.x);
  if (width > 0.39 || width * aspect > 0.45) return "Step back a little";
  if (width < 0.1 || width * aspect < 0.155) return "Move closer";
  if (!visible(0)) return "Face the camera";
  if (points[0].y < 0.09 || Math.min(a.y, b.y) < 0.23)
    return "Tilt the camera up";
  if (points[0].y > 0.41 || Math.max(a.y, b.y) > 0.55)
    return "Tilt the camera down";
  if (![13, 14, 15, 16].every(visible)) return "Show both elbows and hands";
  if (
    [13, 14, 15, 16].some(
      (i) => points[i].x < 0.08 || points[i].x > 0.92 || points[i].y > 0.93,
    )
  )
    return "Step back a little";
  const l = points[15],
    r = points[16];
  if (Math.hypot(l.x - r.x, (l.y - r.y) / aspect) > width * 0.72)
    return "Bring your hands together";
  if ((l.y + r.y) / 2 < (a.y + b.y) / 2)
    return "Lower your hands to waist height";
  return "";
}
export function setupGuide() {
  let since = null,
    last = -Infinity;
  return (points, aspect, time, failed) => {
    const cue = failed
      ? "Line up manually, then start"
      : positioning(points, aspect);
    if (cue || time - last > 350) since = null;
    if (!cue) since ??= time;
    last = time;
    const progress = since === null ? 0 : Math.min(1, (time - since) / 1150);
    return { cue: cue || "In position · Hold still", good: !cue, progress };
  };
}
