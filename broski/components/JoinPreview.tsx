import HeroPeaks from "./HeroPeaks";
import Icon from "./Icon";
import Link from "next/link";
import { byId, weekLabel } from "@/lib/engine";

export type Preview = { name: string; captain?: string | null; members: string[]; locked?: string | null; week?: string | null; nights?: number | string | null };

// What someone sees when they open an invite link, signed in or not: the same trip summary the crew
// sees (where, when, who), whose trip it is, and one button to join.
export default function JoinPreview({ code, p, join }: { code: string; p: Preview | null; join?: () => Promise<void> }) {
  const next = `/login?next=${encodeURIComponent(`/join/${code}`)}`;
  const resort: any = p?.locked ? byId(p.locked) : null;
  const nights = Number(p?.nights) > 0 ? Number(p?.nights) : 4;
  const crew = p?.members || [];
  const shown = crew.slice(0, 6), more = crew.length - shown.length;
  const facts: [string, string, string, string?][] = [
    ["peak", "Where", resort ? resort.label : "Picked by the whole crew", resort ? resort.countryName : "Gondola ranks 215 Alpine resorts on everyone's answers"],
    ["dates", "When", p?.week ? weekLabel(p.week, nights) : "The dates most of you can make", p?.week ? `${nights} nights` : "Everyone marks when they're free"],
    ["users", "Who", shown.length ? `${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}` : "You'd be the first in", shown.length ? `${crew.length} ${crew.length === 1 ? "rider" : "riders"} so far` : undefined],
  ];
  const steps: [string, string, string][] = resort
    ? [["lock", "It's locked", `${resort.label}${p?.week ? `, ${weekLabel(p.week, nights)}` : ""}`], ["sparkles", "1 minute", "Your budget, your level and your player card"], ["plane", "Book your flight", "Mark it, so everyone sees what's left"]]
    : [["sparkles", "2 minutes", "When you're free, your budget, your level"], ["vote", "Vote", "Gondola ranks the resorts for the whole crew, and you like or dislike"], ["lock", `${p?.captain || "The captain"} locks it`, "Then everyone books their flight"]];
  const cta = join ? <form action={join}><button className="btn big" type="submit">Join the trip</button></form> : <Link className="btn big" href={next}>Join the trip</Link>;
  return (
    <div className="join2">
      <div className="j2-art" aria-hidden><HeroPeaks /></div>
      <div className="j2-wrap">
        <Link className="brand" href="/">Gon<span>dola</span></Link>
        <div className="j2-main">
          <div className="j2-l">
            <span className="jp-k">{p?.captain ? `${p.captain} invited you` : "You're invited"}</span>
            <h1>{p?.name || "A ski trip with the crew"}</h1>
            {shown.length > 0 && <div className="j2-avs">{shown.map((n, i) => <i key={i}>{(n || "?")[0]}</i>)}<span>{shown.length === 1 ? `${shown[0]} is in` : `${crew.length} riders are in`}</span></div>}
            <ul className="j2-facts">{facts.map(([i, k, v, sub]) => <li key={k}><span className="j2-i"><Icon name={i} size={20} /></span><span><small>{k}</small><b>{v}</b>{sub && <em>{sub}</em>}</span></li>)}</ul>
            {cta}
            {!join && <p className="hint">Free. Sign in with Google or your email, no password.</p>}
          </div>
          <ol className="j2-steps">{steps.map(([i, t, d], n) => <li key={t}><span className="j2-n">{n + 1}</span><span className="j2-i"><Icon name={i} size={20} /></span><span><b>{t}</b><span>{d}</span></span></li>)}</ol>
        </div>
      </div>
    </div>
  );
}
