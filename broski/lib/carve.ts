// Paths for tiny skiers: follow a line down the hill and swing left and right around it in smooth turns.
export type P = [number, number];
export function carve(at: (t: number) => P, turns: number, amp: number, steps = 120): string {
  const pts: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, [x, y] = at(t);
    const [x2, y2] = at(Math.min(1, t + 0.01)), [x1, y1] = at(Math.max(0, t - 0.01));
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    // Sideways from the fall line; turns are a bit wider in the middle of the run.
    const off = Math.sin(t * Math.PI * 2 * turns) * amp * (0.6 + 0.4 * Math.sin(t * Math.PI));
    pts.push([x + (-dy / len) * off, y + (dx / len) * off]);
  }
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L");
}
