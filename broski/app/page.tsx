import Link from "next/link";
import Peaks from "@/components/Peaks";
import { RESORTS } from "@/lib/engine";
import { hasSupabase } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";
import AccountMenu from "@/components/AccountMenu";

export default async function Home() {
  const sb = await serverClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  const trips = sb && user ? (await sb.from("trips").select("id,name").order("created_at", { ascending: false })).data || [] : [];
  return (
    <div className="wrap">
      <div className="topbar">
        <Link className="brand" href="/">Gon<span>dola</span></Link>
        {hasSupabase && <AccountMenu initial={user ? { name: user.user_metadata?.full_name || user.email?.split("@")[0] || "You", email: user.email || undefined, anon: !!(user as any).is_anonymous } : null} />}
      </div>
      {trips.length > 0 && (
        <section className="panel">
          <h3>Your trips</h3>
          <div className="triplist">{trips.map((t: any) => <Link className="tripitem" key={t.id} href={`/trip/${t.id}`}>{t.name}<span aria-hidden>→</span></Link>)}</div>
        </section>
      )}
      <section className="hero">
        <div className="poster">
          <div className="eyebrow" style={{ color: "var(--sun)", position: "relative" }}>The group ski-trip planner</div>
          <h1>Stop arguing.<br /><span>Start shredding.</span></h1>
          <Peaks />
        </div>
        <p className="lede">Everyone answers a 2-minute survey. Gondola ranks the resorts that fit the whole crew, the captain picks one, and Gondola keeps the bookings, the money, the snow and the crew cards in one place.</p>
        <div className="steps">
          {[["1 · Survey", "Two minutes each: budget, level, ski or board, dates, what matters."], ["2 · Ranking", `The best fits for the group out of ${RESORTS.length} Alpine resorts, each with what it does best and whose budget or level it misses.`], ["3 · Captain picks", "No waiting on everyone: the captain locks the resort and the week."], ["4 · Travel", "Which airport gives the most ski days, with flight and lodging searches."], ["5 · Split", "Log costs and see who owes whom."], ["6 · Crew", "Player cards and AI portraits for every rider."]].map(([t, d]) => (
            <div className="step" key={t}><b>{t}</b><span className="hint">{d}</span></div>
          ))}
        </div>
        <div className="row" style={{ gap: 10 }}>
          <Link className="btn" href="/demo">Try the demo</Link>
          {hasSupabase && <Link className="btn ghost" href={user ? "/new" : "/login?next=/new"}>Start a trip</Link>}
        </div>
      </section>
      <p className="hint" style={{ marginTop: 24 }}><Link href="/privacy">Privacy</Link> · Resort data © OpenSkiData contributors (ODbL) · Weather by Open-Meteo</p>
    </div>
  );
}
