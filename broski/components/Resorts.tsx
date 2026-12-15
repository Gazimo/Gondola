"use client";
import { RESORTS, eur, isGem } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";

export default function Resorts({ store }: { store: TripStore }) {
  const locked = store.trip.details.locked;
  const history = store.trip.details.history || {};
  const list = [...RESORTS].sort((a: any, b: any) => Number(b.id === locked) - Number(a.id === locked));
  return (
    <section className="sec">
      <p className="lede">Per person, March prices. <span className="est">Orange</span> = estimate.</p>
      <div className="tbl"><table>
        <thead><tr><th>Resort</th><th>Blue</th><th>Red</th><th>Black</th><th>Top</th><th>Fly to</th><th>4-day pass</th><th>Apartment</th><th>Hotel</th><th>Been</th></tr></thead>
        <tbody>
          {list.map((r: any) => (
            <tr key={r.id} style={r.id === locked ? { background: "color-mix(in srgb,var(--accent) 8%,transparent)" } : undefined}>
              <td><b>{r.id === locked ? "🔒 " : ""}{r.name}</b>{isGem(r) && <span className="chip gem"> gem</span>}<div className="src">{r.country} · {r.note}</div></td>
              <td className="n">{r.runs.b}</td><td className="n">{r.runs.r}</td><td className="n">{r.runs.k}</td>
              <td className="n">{r.top.toLocaleString("en-US")} m</td><td>{r.air}</td>
              <td className={"n " + (r.est.includes("pass4") ? "est" : "")}>{eur(r.pass4)}</td>
              <td className={"n " + (r.est.includes("lodge") ? "est" : "")}>{eur(r.lodge.apt)}</td>
              <td className={"n " + (r.est.includes("lodge") ? "est" : "")}>{eur(r.lodge.hotel)}</td>
              <td>{(history[r.id] || []).join(", ") || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </section>
  );
}
