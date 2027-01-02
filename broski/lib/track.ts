"use client";
import posthog from "posthog-js";

// Product events, so we can see where crews get stuck: created, joined, answered,
// locked. Only ids and counts, never names, answers or trip content.
export type Ev = "locked_whatsapp" | "trip_started_over" | "trip_cancelled" | "trip_opened" | "survey_saved" | "shortlist_made" | "vote_started" | "vote_up" | "resort_suggested" | "veto_used" | "vote_down" | "resort_locked" | "week_locked"
  | "sign_in_started" | "sign_in_completed" | "photo_uploaded" | "joined_via_invite"
  | "invite_copied" | "invite_link_selected" | "invite_whatsapp" | "invite_step_done" | "nudge_whatsapp" | "booking_added" | "booking_sheet_opened" | "booking_marked" | "expense_added" | "portrait_made" | "flight_saved" | "fare_link_opened" | "flight_search_opened" | "cant_make_it" | "can_make_it_again" | "decision_reopened" | "booking_not_needed";
export function track(e: Ev, props: Record<string, string | number | boolean | undefined> = {}) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN) return;
  // The demo, tour and promo play a made-up crew, so their clicks would look like real trips.
  if (typeof location !== "undefined" && /^\/(demo|tour|promo)(\/|$)/.test(location.pathname)) return;
  // Sharing often leaves the page (WhatsApp opens), so those events go out at once, before it unloads.
  const now = e === "invite_whatsapp" || e === "nudge_whatsapp" || e === "invite_copied" || e === "invite_link_selected";
  try { posthog.capture(e, props, now ? { transport: "sendBeacon", send_instantly: true } : undefined); } catch {}
}
