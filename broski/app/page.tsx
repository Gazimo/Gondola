import Link from "next/link";
import Script from "next/script";
import Route from "@/components/Route";
import { RESORTS } from "@/lib/engine";
import { hasSupabase } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";
import AccountMenu from "@/components/AccountMenu";
import { NextTrip, type TripRow } from "@/components/TripsList";
import AppTabs from "@/components/AppTabs";

export default async function Home() {
  const sb = await serverClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  let trips: TripRow[] = [];
  if (sb && user) {
    const full = await sb.from("trips").select("id,name,created_at,details,trip_members(user_id,display_name,role),responses(user_id,data)").order("created_at", { ascending: false });
    trips = (full.error ? (await sb.from("trips").select("id,name").order("created_at", { ascending: false })).data : full.data) as TripRow[] || [];
  }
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
          {trips.length > 0 && <NextTrip trips={trips} meId={user?.id || null} />}
          <div className="eyebrow">The group ski-trip planner</div>
          <h1>Stop arguing.<br /><span>Start shredding.</span></h1>
          <p className="land-sub">Everyone answers. Gondola finds the resort that works for the whole crew.</p>
          <div className="land-cta">
            <Link className="btn" href={start}>{startLabel}</Link>
            {hasSupabase && <Link className="land-ex" href="/demo">See an example trip →</Link>}
          </div>
        </div>
        <h2 className="sr-only">How it works</h2>
        <Route stops={STEPS.map(([title, text, icon]) => ({ title, text, icon }))} />
      </section>
      <div className="wrap land-body">
        <div className="land-end">
          <Link className="btn" href={start}>{startLabel}</Link>
          <span className="hint">Free. No bookings, no ads.</span>
        </div>
        <p className="hint"><Link href="/privacy">Privacy</Link> · Resort data © OpenSkiData contributors (ODbL) · Weather by Open-Meteo</p>
      </div>
      {user && <AppTabs />}
      {/* Travelpayouts Drive, on the home page only, so the account can finish its setup. It stays off the trip pages. */}
      <Script id="tp-drive" strategy="afterInteractive">{`(function(){var s=document.createElement("script");s.async=1;s.setAttribute("data-cmp-ab","2");s.src="https://emrld.ltd/NjI0MzU2.js?t=624356";document.head.appendChild(s);})();`}</Script>
    </>
  );
}
