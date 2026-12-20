import { redirect } from "next/navigation";
import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import TripApp from "@/components/TripApp";

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect(`/login?next=/trip/${id}`);
  const { data: t } = await sb.from("trips").select("id,name,join_code,owner,details").eq("id", id).maybeSingle();
  if (!t) return <div className="wrap"><Link className="brand" href="/">Gon<span>dola</span></Link><div className="panel"><h2>No access</h2><p className="hint">You&apos;re not on this trip. Ask for the invite link.</p></div></div>;
  return <TripApp mode="live" userId={u.user.id} trip={{ id: t.id, name: t.name, joinCode: t.join_code, ownerId: t.owner, details: t.details || {} }} />;
}
