"use client";
import Icon from "./Icon";
import { SKILL, RIDE, LODGING, eur, dayLabel, monthLabel } from "@/lib/engine";
import type { TripStore } from "@/lib/useTrip";
import type { Answers } from "@/lib/types";

const HUES = [205, 280, 150, 25, 330, 55, 180, 250];
const hue = (s: string) => HUES[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];

// A small round initial for a rider, the same colour everywhere.
export function Initial({ name, id, size = 22 }: { name: string; id: string; size?: number }) {
  return <span className="ini" title={name} style={{ width: size, height: size, fontSize: Math.round(size * 0.45), background: `hsl(${hue(id)} 45% 42%)` }}>{(name || "?").trim().charAt(0).toUpperCase()}</span>;
}

export function freeLabel(a: Answers): string {
  const r = a.avail?.ranges || [], m = a.avail?.months || [];
  const parts = [...m.map((x) => `${monthLabel(x)}, any dates`), ...r.map(([x, y]) => `${dayLabel(x)}–${dayLabel(y)}`)];
  if (!parts.length) return "Not marked";
  return parts.length > 2 ? `${parts.slice(0, 2).join(" · ")} +${parts.length - 2}` : parts.join(" · ");
}
const LODGE_ICON: Record<string, string> = { apt: "house", hotel: "hotel", both: "bath" };

// Everyone's answers in one read-only table: only what the captain decides on.
export default function CrewAnswers({ store }: { store: TripStore }) {
  const byId = new Map(store.responses.map((r) => [r.userId, r]));
  const name = (id: string) => store.members.find((m) => m.id === id)?.name || "Someone";
  const rows = store.members.filter((m) => byId.has(m.id));
  const missing = store.members.filter((m) => !byId.has(m.id));
  return (
    <div className="panel crewans" data-private>
      <h3>Crew answers</h3>
      {rows.length ? (
        <div className="cat-wrap">
          <table className="cat">
            <thead><tr><th scope="col">Rider</th><th scope="col">Free</th><th scope="col">Nights</th><th scope="col">Budget</th><th scope="col">Level</th><th scope="col">Sleep</th></tr></thead>
            <tbody>{rows.map((m) => {
              const a = byId.get(m.id)!;
              const lodging = (Array.isArray(a.lodging) ? a.lodging : [a.lodging]) as string[];
              return (
                <tr key={m.id}>
                  <th scope="row"><Initial name={m.name} id={m.id} />{(m.name || "?").split(" ")[0]}{m.id === store.meId ? <small> (you)</small> : null}</th>
                  <td>{freeLabel(a)}</td>
                  <td>{a.nights}</td>
                  <td>{eur(a.budget)}</td>
                  <td>{SKILL.find((s: any) => s.v === +a.skill)?.l || "?"} {RIDE.find((x: any) => x.v === a.ride)?.e ? <Icon name={RIDE.find((x: any) => x.v === a.ride).e} size={14} /> : null}</td>
                  <td aria-label={lodging.map((l) => LODGING.find((x: any) => x.v === l)?.l).filter(Boolean).join(", ")}>{lodging.map((l) => LODGE_ICON[l] ? <Icon key={l} name={LODGE_ICON[l]} size={15} /> : null)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : <p className="hint">No answers yet.</p>}
      {missing.length > 0 && <p className="hint">No survey yet from {missing.map((m) => name(m.id)).join(", ")}.</p>}
    </div>
  );
}
