import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import JoinPreview, { type Preview } from "@/components/JoinPreview";

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data: u } = await sb.auth.getUser();
  if (!u.user) {
    // Show the trip first; if the preview function isn't in the database yet, the page still works without details.
    const { data: p } = await sb.rpc("trip_preview", { code });
    return <JoinPreview code={code} p={(p as Preview) || null} />;
  }
  const { data, error } = await sb.rpc("join_trip", { code });
  if (error || !data) return <div className="wrap"><div className="panel"><h2>Invite link not valid</h2><p className="hint">Ask the trip captain for a fresh link.</p></div></div>;
  redirect(`/trip/${data}?via=invite`);
}
