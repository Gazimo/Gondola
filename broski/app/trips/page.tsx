import Link from "next/link";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import AccountMenu from "@/components/AccountMenu";
import TripsList, { type TripRow } from "@/components/TripsList";
import AppTabs from "@/components/AppTabs";

// All your trips, where a travel app keeps them: under Trips, not on the home page.
export default async function Trips() {
  const sb = await serverClient();
  const user = sb ? (await sb.auth.getUser()).data.user : null;
  if (!sb || !user) redirect("/login?next=/trips");
  const full = await sb.from("trips").select("id,name,created_at,details,trip_members(user_id,display_name,role),responses(user_id,data)").order("created_at", { ascending: false });
  const trips = ((full.error ? (await sb.from("trips").select("id,name").order("created_at", { ascending: false })).data : full.data) as TripRow[]) || [];
  return (
    <>
      <div className="wrap tripspage">
        <div className="topbar"><Link className="brand" href="/">Gon<span>dola</span></Link>
          <AccountMenu initial={{ name: user.user_metadata?.full_name || user.email?.split("@")[0] || "You", email: user.email || undefined, anon: !!(user as any).is_anonymous }} /></div>
        <div className="tp-h"><h1>Your trips</h1><Link className="btn" href="/new">New trip</Link></div>
        {trips.length ? <TripsList trips={trips} /> : <p className="lede">No trips yet. Start one and invite the crew.</p>}
      </div>
      <AppTabs />
    </>
  );
}
