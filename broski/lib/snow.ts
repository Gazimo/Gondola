// A plain verdict on today's snow, from the model's depth on the ground (metres), what fell in the
// last 3 days (cm) and the temperature now (°C).
export type Cond = { label: string; tone: "pow" | "good" | "ok" | "thin"; text: string };

export function conditions(depthM: number | null, fresh: number, temp: number | null): Cond {
  const cm = depthM == null ? null : Math.round(depthM * 100);
  const warm = temp != null && temp > 3;
  const bits = [cm == null ? "No depth reading" : `${cm} cm on the ground`, fresh >= 1 ? `${fresh} cm fell in the last 3 days` : "no new snow in the last 3 days"];
  if (temp != null) bits.push(`${Math.round(temp)}°C now${warm ? ", so it will be soft" : ""}`);
  const text = bits.join(", ") + ".";
  if (fresh >= 20 && (cm ?? 0) >= 30) return { label: "Fresh powder", tone: "pow", text };
  if (cm == null) return { label: fresh >= 5 ? "New snow" : "Unknown base", tone: "ok", text };
  if (cm >= 100) return { label: warm ? "Deep base, soft" : "Deep base", tone: "good", text };
  if (cm >= 50) return { label: warm ? "Good base, soft" : "Good base", tone: "good", text };
  if (cm >= 20) return { label: "Thin cover", tone: "ok", text };
  return { label: "Little snow", tone: "thin", text };
}
