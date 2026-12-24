// A small emoji burst from a point on the screen (the old app's slider and chip effect).
export function burst(x: number, y: number, list: string[], n = 6) {
  if (typeof window === "undefined" || !list.length) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  let box = document.querySelector<HTMLDivElement>(".fx");
  if (!box) { box = document.createElement("div"); box.className = "fx"; box.setAttribute("aria-hidden", "true"); document.body.appendChild(box); }
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.textContent = list[i % list.length];
    s.style.left = x + "px"; s.style.top = y + "px";
    s.style.setProperty("--dx", Math.round((Math.random() - 0.5) * 120) + "px");
    s.style.setProperty("--dy", Math.round(-40 - Math.random() * 80) + "px");
    s.style.setProperty("--sc", (0.8 + Math.random() * 0.6).toFixed(2));
    s.style.setProperty("--rot", Math.round((Math.random() - 0.5) * 60) + "deg");
    box.appendChild(s);
    setTimeout(() => s.remove(), 1200);
  }
}
