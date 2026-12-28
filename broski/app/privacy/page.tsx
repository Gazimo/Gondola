import Link from "next/link";
export const metadata = { title: "Gondola · privacy" };

export default function Privacy() {
  return (
    <div className="wrap">
      <Link className="brand" href="/">Gon<span>dola</span></Link>
      <div className="panel" style={{ maxWidth: 680 }}>
        <h2>Privacy</h2>
        <p>Gondola is a hobby project for planning ski trips with friends. Here is what it keeps and where it goes.</p>
        <ul>
          <li><b>Your trip:</b> the name you join with, your survey answers, costs, bookings and your crew card are stored in our database (Supabase) and visible only to the riders in that trip.</li>
          <li><b>Sign-in:</b> joining with just a name creates an account tied to this browser. If you add an email, it&apos;s used only to sign you in.</li>
          <li><b>Portraits:</b> photos you upload for a portrait are sent to Google&apos;s Gemini image model to make the picture, and are not stored by Gondola. The finished portrait is stored privately and shown only to your trip.</li>
          <li><b>Usage analytics:</b> we count which steps crews reach (for example, that a resort was locked) with PostHog, to see what works. We also keep anonymous recordings of how pages are used (clicks, scrolling and Gondola's own buttons and headings), to see where people get stuck. In them everything you type, all photos, and your trip's names, answers, costs and booking details are hidden, so they are never recorded. We honour Do Not Track.</li>
          <li><b>Sign-in with Google:</b> if you use it, Google tells us your name and email address, and nothing else.</li>
          <li><b>Flight prices:</b> to show recent fares we send Travelpayouts your crew&apos;s home airport and travel month, never who you are.</li>
          <li><b>Snow and resort data:</b> comes from OpenSkiData, Open-Meteo and OpenStreetMap. No personal data is sent to them.</li>
          <li><b>Delete:</b> the captain can delete a trip, and that removes everything in it. Riders can leave a trip at any time.</li>
        </ul>
        <p className="hint">Questions or a request to delete your data: ask the person who invited you, or contact the site owner.</p>
      </div>
    </div>
  );
}
