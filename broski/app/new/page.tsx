import { redirect } from "next/navigation";
import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import SubmitButton from "@/components/SubmitButton";

async function create(form: FormData) {
  "use server";
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const name = String(form.get("name") || "").trim() || "Ski trip";
  const { data, error } = await sb.rpc("create_trip", { trip_name: name });
  if (error || !data) redirect("/login?next=/new");
  redirect(`/trip/${data}`);
}

export default async function NewTrip() {
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login?next=/new");
  return (
    <div className="wrap">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <form action={create} className="panel" style={{ maxWidth: 480 }}>
        <h2>New trip</h2>
        <label className="fld"><span>Trip name</span>
          <input className="field" name="name" placeholder="e.g. Alps 2027" maxLength={80} required autoFocus /></label>
        <SubmitButton label="Create trip" busy="Creating your trip…" />
      </form>
    </div>
  );
}
