"use client";
import posthog from "posthog-js";

// Product events, so we can see where crews get stuck: created, joined, answered, shortlisted,
// vetoed, locked. Only ids and counts, never names, answers or trip content.
export type Ev = "trip_opened" | "survey_saved" | "shortlist_made" | "vote_started" | "vote_up" | "resort_suggested" | "veto_used" | "resort_locked" | "week_locked"
  | "invite_copied" | "nudge_whatsapp" | "booking_added" | "expense_added" | "portrait_made" | "flight_saved" | "fare_link_opened";
export function track(e: Ev, props: Record<string, string | number | boolean | undefined> = {}) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN) return;
  try { posthog.capture(e, props); } catch {}
}
