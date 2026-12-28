import posthog from "posthog-js";

// Product analytics (PostHog), only when a project token is set. Session recordings are on so we
// can see where visitors get stuck, with every input and all page text masked, so names, emails
// and trip details never leave the browser. No profiles for anonymous visitors; see /privacy.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
if (token) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
    defaults: "2026-08-30",
    person_profiles: "identified_only",
    disable_session_recording: false,
    session_recording: { maskAllInputs: true, maskTextSelector: "*", blockSelector: "img, [data-private]" },
    mask_all_text: true,
    mask_all_element_attributes: true,
    respect_dnt: true,
  });
}
