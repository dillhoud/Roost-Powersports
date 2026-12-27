"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { City } from "@/lib/listings";
import { DEFAULT_RADIUS, RADIUS_STEPS } from "@/lib/search";

const ANY = RADIUS_STEPS.length; // slider position past the last stop = any distance

/**
 * Where to search: a province, a city (filtered to that province) or the buyer's own location,
 * and a distance slider from that point. Lives inside the search page's auto-submitting form.
 */
export function RegionFilter({
  provinces,
  cities,
  initial,
}: {
  provinces: [string, string][];
  cities: City[];
  initial: { province?: string; near?: string; radius?: number; lat?: number; lon?: number };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [province, setProvince] = useState(initial.province ?? "");
  const [near, setNear] = useState(initial.near ?? (initial.lat !== undefined ? "__me" : ""));
  const [coords, setCoords] = useState(initial.lat !== undefined && initial.lon !== undefined ? { lat: initial.lat, lon: initial.lon } : null);
  const startStep = initial.radius ? RADIUS_STEPS.findIndex((r) => r >= initial.radius!) : ANY;
  const [step, setStep] = useState(startStep === -1 ? ANY : startStep);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");
  const hasOrigin = near !== "";
  const radius = step >= ANY ? "" : String(RADIUS_STEPS[step]);
  const shownCities = province ? cities.filter((c) => c.province === province) : cities;

  const submit = () => ref.current?.closest("form")?.requestSubmit();

  function locate() {
    if (!navigator.geolocation) return setGeoError("Your browser can't share its location. Pick a city instead.");
    setLocating(true);
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Two decimals (about 1 km) is plenty for distances and keeps the exact spot out of the link.
        flushSync(() => {
          setCoords({ lat: Math.round(pos.coords.latitude * 100) / 100, lon: Math.round(pos.coords.longitude * 100) / 100 });
          setNear("__me");
          setProvince("");
          if (step >= ANY) setStep(RADIUS_STEPS.indexOf(DEFAULT_RADIUS));
          setLocating(false);
        });
        submit();
      },
      () => {
        setLocating(false);
        setGeoError("Couldn't get your location. Pick a city instead.");
      },
      { timeout: 10_000, maximumAge: 600_000 },
    );
  }

  return (
    <div ref={ref} className="space-y-3">
      <div>
        <label className="label" htmlFor="province">Province</label>
        <select
          id="province"
          name="province"
          value={province}
          onChange={(e) => {
            setProvince(e.target.value);
            // A city in another province no longer makes sense.
            if (near !== "__me" && near && !cities.some((c) => c.name === near && (!e.target.value || c.province === e.target.value))) setNear("");
          }}
          className="field"
        >
          <option value="">All of Canada</option>
          {provinces.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="near">Near</label>
        <select
          id="near"
          value={near}
          onChange={(e) => {
            setNear(e.target.value);
            if (e.target.value !== "__me") setCoords(null);
            if (e.target.value && step >= ANY) setStep(RADIUS_STEPS.indexOf(DEFAULT_RADIUS));
          }}
          className="field"
        >
          <option value="">{province ? "Anywhere in the province" : "Anywhere"}</option>
          {coords && <option value="__me">My location</option>}
          {shownCities.map((c) => <option key={c.name} value={c.name}>{c.name}, {c.province}</option>)}
        </select>
        {near && near !== "__me" && <input type="hidden" name="near" value={near} />}
        {near === "__me" && coords && (
          <>
            <input type="hidden" name="lat" value={coords.lat} />
            <input type="hidden" name="lon" value={coords.lon} />
          </>
        )}
        <button type="button" onClick={locate} disabled={locating} className="mt-1.5 text-xs font-semibold text-brand-400 hover:underline disabled:opacity-60">
          {locating ? "Finding you…" : "⌖ Use my location"}
        </button>
        {geoError && <p className="mt-1 text-xs text-amber-300">{geoError}</p>}
      </div>
      <div className={hasOrigin ? "" : "opacity-50"}>
        <div className="flex items-baseline justify-between">
          <label className="label" htmlFor="radius-slider">Distance</label>
          <span className="text-sm font-semibold text-white tabular-nums">{!hasOrigin ? "—" : step >= ANY ? "Any distance" : `Within ${RADIUS_STEPS[step]} km`}</span>
        </div>
        <input
          id="radius-slider"
          type="range"
          min={0}
          max={ANY}
          step={1}
          value={step}
          disabled={!hasOrigin}
          onChange={(e) => setStep(Number(e.target.value))}
          aria-valuetext={step >= ANY ? "Any distance" : `${RADIUS_STEPS[step]} km`}
          className="w-full accent-brand-500"
        />
        <div className="flex justify-between text-[10px] text-zinc-600" aria-hidden>
          <span>{RADIUS_STEPS[0]} km</span>
          <span>{RADIUS_STEPS[Math.floor(ANY / 2)]} km</span>
          <span>Any</span>
        </div>
        {hasOrigin && radius && <input type="hidden" name="radius" value={radius} />}
        {!hasOrigin && <p className="mt-1 text-xs text-zinc-600">Pick a city or use your location to search by distance.</p>}
      </div>
    </div>
  );
}
