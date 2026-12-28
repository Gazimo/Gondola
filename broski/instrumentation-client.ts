import posthog from "posthog-js";

// Product analytics (PostHog), only when a project token is set. Session recordings are on so we
// can see where visitors get stuck. The app's own text (buttons, headings, labels) shows; anything
// people typed or that belongs to a trip is hidden before it leaves the browser: every input, all
// images, any area marked data-private, and any text holding a trip's names, notes or numbers
// (the trip page lists those in window.__gondolaPrivate). No profiles for anonymous visitors.
const stars = (t: string) => t.replace(/\S/g, "*");
function maskTextFn(text: string, el: HTMLElement | null): string {
  if (!text.trim()) return text;
  if (el?.closest?.("[data-private]")) return stars(text);
  const priv: string[] = (window as any).__gondolaPrivate || [];
  const low = text.toLowerCase();
  if (priv.some((x) => x && low.includes(x))) return stars(text);
  if (/@|\d{3,}/.test(text) && /^\/(trip|join)\//.test(location.pathname)) return stars(text);
  return text;
}

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
if (token) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
    defaults: "2026-08-30",
    person_profiles: "identified_only",
    disable_session_recording: false,
    session_recording: { maskAllInputs: true, maskTextSelector: "*", maskTextFn, blockSelector: "img" },
    mask_all_text: true,
    mask_all_element_attributes: true,
    respect_dnt: true,
  });
}
