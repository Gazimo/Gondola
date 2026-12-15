import { NextResponse } from "next/server";

// Euro exchange rates from the ECB via Frankfurter, cached for 12 hours.
export async function GET() {
  try {
    const r = await fetch("https://api.frankfurter.app/latest?from=EUR&to=USD,CHF,GBP,ILS", { next: { revalidate: 43200 } });
    const j = await r.json();
    return NextResponse.json({ EUR: 1, ...j.rates, live: true });
  } catch {
    return NextResponse.json({ EUR: 1, USD: 1.16, CHF: 0.93, GBP: 0.86, ILS: 4.3, live: false });
  }
}
