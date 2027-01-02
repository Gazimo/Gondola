import Link from "next/link";
import { byId, weekLabel } from "@/lib/engine";

export type Preview = { name: string; captain?: string | null; members: string[]; locked?: string | null; week?: string | null; nights?: number | string | null };

// What someone sees when they open an invite link, signed in or not: the same trip summary the crew
// sees (where, when, who), whose trip it is, and one button to join.
export default function JoinPreview({ code, p, join }: { code: string; p: Preview | null; join?: () => Promise<void> }) {
  const next = `/login?next=${encodeURIComponent(`/join/${code}`)}`;
  const resort: any = p?.locked ? byId(p.locked) : null;
  const nights = Number(p?.nights) > 0 ? Number(p?.nights) : 4;
  const shown = (p?.members || []).slice(0, 6), more = (p?.members.length || 0) - shown.length;
  const rows: [string, string, string?][] = [
    ["Where", resort ? resort.label : "Picked from everyone's answers", resort ? resort.countryName : "Gondola ranks 215 Alpine resorts for the crew"],
    ["When", p?.week ? weekLabel(p.week, nights) : "Everyone marks when they're free"],
    ["Who", shown.length ? `${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}` : "You'd be the first", shown.length ? `${p!.members.length} ${p!.members.length === 1 ? "rider" : "riders"} so far` : undefined],
  ];
  return (
    <div className="wrap join">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <div className="jp">
        <span className="jp-k">{p?.captain ? `${p.captain} invited you` : "You're invited"}</span>
        <section className="ovw tcard" aria-label="Trip summary">
          <div className="ovw-h"><h1>{p?.name || "A ski trip"}</h1></div>
          <dl className="ovw-f">{rows.map(([k, v, sub]) => <div key={k}><dt>{k}</dt><dd>{v}{sub && <small>{sub}</small>}</dd></div>)}</dl>
        </section>
        <ol className="jp-steps">
          {resort ? <><li><b>It&apos;s locked:</b> {resort.label}{p?.week ? `, ${weekLabel(p.week, nights)}` : ""}</li><li><b>1 minute:</b> your budget, your level and your player card</li><li><b>Then book your flight</b> and mark it, so everyone sees what&apos;s left</li></> : <>
            <li><b>2 minutes:</b> when you&apos;re free, your budget, your level</li>
            <li><b>Gondola ranks</b> the resorts for the whole crew, and you vote</li>
            <li><b>{p?.captain || "The captain"} locks it,</b> and everyone books</li>
          </>}
        </ol>
        {join ? <form action={join}><button className="btn" type="submit">Join the trip</button></form> : <Link className="btn" href={next}>Join the trip</Link>}
      </div>
    </div>
  );
}
