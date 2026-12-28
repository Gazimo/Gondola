import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";

export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect(`/login?next=/join/${encodeURIComponent(code)}`);
  const { data, error } = await sb.rpc("join_trip", { code });
  if (error || !data) return <div className="wrap"><div className="panel"><h2>Invite link not valid</h2><p className="hint">Ask the trip captain for a fresh link.</p></div></div>;
  redirect(`/trip/${data}?via=invite`);
}
