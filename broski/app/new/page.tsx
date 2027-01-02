import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import Start from "./Start";

// No screen just for a name: the trip starts right away and the captain lands on the survey.
export default async function NewTrip() {
  const sb = await serverClient();
  if (!sb) redirect("/demo");
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login?next=/new");
  return <Start />;
}
