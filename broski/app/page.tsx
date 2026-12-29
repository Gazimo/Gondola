import Link from "next/link";
import HeroPeaks from "@/components/HeroPeaks";
import { RESORTS } from "@/lib/engine";
import { hasSupabase } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";
import AccountMenu from "@/components/AccountMenu";

export default async function Home() {
  const sb = await serverClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  const trips = sb && user ? (await sb.from("trips").select("id,name").order("created_at", { ascending: false })).data || [] : [];
  const start = hasSupabase ? (user ? "/new" : "/login?next=/new") : "/demo";
  const startLabel = hasSupabase ? "Start a trip" : "Try the demo";
  const STEPS: [string, string, React.ReactNode][] = [
    ["Everyone answers", "2 minutes each", <path key="i" d="M9 4h6M8 3h8v3H8zM6 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1M8 13l3 3 5-6" />],
    ["Gondola ranks", `${RESORTS.length} Alpine resorts, best fit first`, <path key="i" d="M4 20h16M6 20v-6h4v6M10 20V8h4v12M14 20v-9h4v9" />],
    ["The captain picks", "Resort and dates, locked", <path key="i" d="M3 20l6-10 4 6 2-3 6 7zM9 10V3l6 2.5L9 8" />],
    ["Book and go", "Flights, costs and snow in one place", <path key="i" d="M3 13l7-2 4-7 2 1-2 6 5-1 2-3 1 1-2 5-15 4zM5 20h14" />],
  ];
  return (
    <>
      <section className="land">
        <div className="land-top">
          <Link className="brand" href="/">Gon<span>dola</span></Link>
          {hasSupabase && <AccountMenu initial={user ? { name: user.user_metadata?.full_name || user.email?.split("@")[0] || "You", email: user.email || undefined, anon: !!(user as any).is_anonymous } : null} />}
        </div>
        <div className="land-copy">
          <div className="eyebrow">The group ski-trip planner</div>
          <h1>Stop arguing.<br /><span>Start shredding.</span></h1>
          <p className="land-sub">Everyone answers. Gondola finds the resort that works for the whole crew.</p>
          <div className="land-cta">
            <Link className="btn" href={start}>{startLabel}</Link>
            {hasSupabase && <Link className="land-ex" href="/demo">See an example trip →</Link>}
          </div>
        </div>
        <HeroPeaks />
      </section>
      <div className="wrap land-body">
        {trips.length > 0 && (
          <section className="panel">
            <h3>Your trips</h3>
            <div className="triplist">{trips.map((t: any) => <Link className="tripitem" key={t.id} href={`/trip/${t.id}`}>{t.name}<span aria-hidden>→</span></Link>)}</div>
          </section>
        )}
        <section className="how">
          <h2>How it works</h2>
          <ol className="howsteps">
            {STEPS.map(([t, d, icon], i) => (
              <li key={t}>
                <span className="hs-ic" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icon}</svg><i>{i + 1}</i></span>
                <span className="hs-t"><b>{t}</b><span>{d}</span></span>
              </li>
            ))}
          </ol>
        </section>
        <div className="land-end">
          <Link className="btn" href={start}>{startLabel}</Link>
          <span className="hint">Free. No bookings, no ads.</span>
        </div>
        <p className="hint"><Link href="/privacy">Privacy</Link> · Resort data © OpenSkiData contributors (ODbL) · Weather by Open-Meteo</p>
      </div>
    </>
  );
}
