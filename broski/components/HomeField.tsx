"use client";
import { HOME_AIRPORTS } from "@/lib/engine";

// Home airport on the new-trip form: type a city or code and pick from the list.
export default function HomeField() {
  return (
    <label className="fld"><span>Where does the crew fly from?</span>
      <input className="field" name="home" list="home-airports" required autoComplete="off" placeholder="City or airport code, e.g. Tel Aviv or LHR" />
      <datalist id="home-airports">{HOME_AIRPORTS.map((a) => <option key={a.code} value={`${a.city || a.name} (${a.code})`} />)}</datalist>
    </label>
  );
}
