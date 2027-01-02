"use server";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";

// Creates the trip with a name from the captain's first name ("Omri's ski trip"); it can be renamed later.
export async function createTrip() {
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login?next=/new");
  const meta: any = data.user.user_metadata || {};
  const first = String(meta.full_name || meta.name || "").trim().split(/\s+/)[0] || "";
  const { data: id, error } = await sb.rpc("create_trip", { trip_name: first ? `${first}'s ski trip` : "Ski trip" });
  if (error || !id) return { error: "Couldn't start the trip. Try again in a moment." };
  redirect(`/trip/${id}`);
}
