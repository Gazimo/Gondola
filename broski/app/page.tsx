import Link from "next/link";
import { hasSupabase } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";

export default async function Home() {
  const sb = await serverClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  const trips = sb && user ? (await sb.from("trips").select("id,name").order("created_at", { ascending: false })).data || [] : [];
  return (
    <div className="wrap">
      <div className="topbar">
        <Link className="brand" href="/">Gon<span>dola</span></Link>
        {hasSupabase && (user ? <span className="hint">{user.email}</span> : <Link className="btn ghost small" href="/login">Sign in</Link>)}
      </div>
      <section className="hero">
        <div className="eyebrow">The group ski-trip planner</div>
        <h1>Stop arguing.<br /><span>Start shredding.</span></h1>
        <p className="lede">Everyone answers a 2-minute survey. Gondola turns it into a resort ranking the whole crew agrees on, then keeps the bookings, the money, the snow and the crew cards in one place.</p>
        <div className="steps">
          {[["Survey", "Budget, level, ski or board, what matters, vetoes."], ["Rank", "Group-weighted ranking of 21 Alpine resorts."], ["Book", "Flights, car and lodging in one list."], ["Split", "Expense log that settles who owes whom."], ["Snow", "Live 7-day forecast at riding altitude."], ["Crew", "Video-game player cards for every rider."]].map(([t, d]) => (
            <div className="step" key={t}><b>{t}</b><span className="hint">{d}</span></div>
          ))}
        </div>
        <div className="row" style={{ gap: 10 }}>
          <Link className="btn" href="/demo">Try the demo</Link>
          {hasSupabase && <Link className="btn ghost" href={user ? "/new" : "/login?next=/new"}>Start a trip</Link>}
        </div>
      </section>
      {trips.length > 0 && (
        <section className="panel">
          <h3>Your trips</h3>
          {trips.map((t: any) => <div key={t.id}><Link href={`/trip/${t.id}`}>{t.name}</Link></div>)}
        </section>
      )}
    </div>
  );
}
