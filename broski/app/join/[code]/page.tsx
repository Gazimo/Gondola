import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import JoinPreview, { type Preview } from "@/components/JoinPreview";

async function join(code: string) {
  "use server";
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data, error } = await sb.rpc("join_trip", { code });
  if (error || !data) redirect(`/join/${encodeURIComponent(code)}?bad=1`);
  redirect(`/trip/${data}?via=invite`);
}

// Whoever opens an invite link sees the trip first (where, when, who's in), signed in or not, and joins from there.
// If the preview function isn't in the database yet, a signed-in rider joins straight away, as before.
export default async function Join({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ bad?: string }> }) {
  const { code } = await params;
  const { bad } = await searchParams;
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  if (bad) return <div className="wrap"><div className="panel"><h2>Invite link not valid</h2><p className="hint">Ask the trip captain for a fresh link.</p></div></div>;
  const { data: u } = await sb.auth.getUser();
  const { data: p, error } = await sb.rpc("trip_preview", { code });
  if (u.user) {
    // Already on this trip: go straight in.
    const { data: mine } = await sb.from("trips").select("id").eq("join_code", code).maybeSingle();
    if (mine?.id) redirect(`/trip/${mine.id}`);
    // Joining is always the rider's own tap, after they've seen the trip. If the preview can't be read, the
    // page still asks before joining, with what it knows.
    return <JoinPreview code={code} p={!error && p ? (p as Preview) : null} join={join.bind(null, code)} />;
  }
  return <JoinPreview code={code} p={(p as Preview) || null} />;
}
