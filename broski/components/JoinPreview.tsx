import Link from "next/link";
import { byId, weekLabel } from "@/lib/engine";

export type Preview = { name: string; captain?: string | null; members: string[]; locked?: string | null; week?: string | null };

// What someone sees when they open an invite link and aren't signed in yet:
// whose trip it is, who's already in, and what joining takes.
export default function JoinPreview({ code, p }: { code: string; p: Preview | null }) {
  const next = `/login?next=${encodeURIComponent(`/join/${code}`)}`;
  const resort: any = p?.locked ? byId(p.locked) : null;
  const shown = (p?.members || []).slice(0, 6), more = (p?.members.length || 0) - shown.length;
  return (
    <div className="wrap join">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <div className="jp">
        <span className="jp-k">{p?.captain ? `${p.captain} invited you` : "You're invited"}</span>
        <h1>{p?.name || "A ski trip"}</h1>
        {resort && <p className="jp-where">{resort.label}{p?.week ? ` · ${weekLabel(p.week, 4)}` : ""}</p>}
        {shown.length > 0 && <div className="jp-crew">
          <span className="jp-avs">{shown.map((n, i) => <i key={i}>{(n || "?")[0]}</i>)}{more > 0 && <i className="plus">+{more}</i>}</span>
          <span>{shown.join(", ")}{more > 0 ? ` and ${more} more` : ""} {p!.members.length === 1 ? "is" : "are"} in</span>
        </div>}
        <ol className="jp-steps">
          <li><b>2 minutes:</b> when you&apos;re free, your budget, your level</li>
          <li><b>Gondola ranks</b> the resorts for the whole crew</li>
          <li><b>{p?.captain || "The captain"} picks,</b> and everyone books</li>
        </ol>
        <Link className="btn" href={next}>Join the trip</Link>
      </div>
    </div>
  );
}
