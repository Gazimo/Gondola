"use client";
import { useState } from "react";
import { AirportPicker } from "./AirportPicker";

// Home airport on the new-trip form. Tel Aviv is filled in, since most crews start there.
export default function HomeField() {
  const [code, setCode] = useState("TLV");
  return (
    <div className="fld"><label htmlFor="f-new-home"><span>Where does the crew fly from?</span></label>
      <AirportPicker id="f-new-home" value={code} onChange={setCode} />
      <input type="hidden" name="home" value={code} />
    </div>
  );
}
