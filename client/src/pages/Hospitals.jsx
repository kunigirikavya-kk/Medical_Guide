import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { searchHospitals } from "../api.js";

function HospitalPhoto({ photoName, name, attributions = [] }) {
  const [failed, setFailed] = useState(false);
  if (!photoName || failed) {
    return <div className="flex h-48 items-center justify-center bg-gradient-to-br from-emerald-50 to-sky-100 text-5xl" aria-label="Hospital photo unavailable">🏥</div>;
  }
  return (
    <div>
    <img
      className="h-48 w-full object-cover"
      src={`/api/hospitals/photo?name=${encodeURIComponent(photoName)}`}
      alt={`${name} exterior`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
    {attributions.length > 0 && <p className="px-3 py-1 text-[10px] text-slate-500">{attributions.map((item) => item.displayName).filter(Boolean).join(", ")}</p>}
    </div>
  );
}

export default function Hospitals() {
  const [query, setQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function runSearch(searchTerm) {
    setLoading(true);
    setError("");
    setSearched(true);
    try {
      const result = await searchHospitals(searchTerm);
      setHospitals(Array.isArray(result.hospitals) ? result.hospitals : []);
      setQuery(result.query || searchTerm || "hospitals in India");
    } catch (err) {
      setHospitals([]);
      setError(err.message || "Hospital search failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch("");
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    runSearch(searchInput.trim());
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Hospital discovery</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Find hospitals across India</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Search by city, state, or hospital name. Results and available photos come from Google Places and may not cover every hospital.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <label className="sr-only" htmlFor="hospital-search">Search hospitals by city, state, or name</label>
        <input
          id="hospital-search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Try Pune, Maharashtra or a hospital name"
          maxLength={100}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />
        <button type="submit" disabled={loading} className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? "Searching…" : "Search hospitals"}
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Hospital directory unavailable</p>
          <p className="mt-1">{error}</p>
          <button type="button" onClick={() => runSearch(searchInput.trim())} className="mt-3 font-semibold underline">Try again</button>
        </div>
      )}

      {loading && hospitals.length === 0 && <p role="status" className="text-sm text-slate-500">Loading hospital results…</p>}

      {!loading && !error && searched && hospitals.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-900">No hospitals found</h2>
          <p className="mt-2 text-sm text-slate-600">Try a city or state name, such as Pune, Delhi, or Karnataka.</p>
        </div>
      )}

      {hospitals.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600"><span className="font-semibold text-slate-900">{hospitals.length}</span> results · {query}</p>
            <span className="text-xs text-slate-500">Source: Google Places</span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {hospitals.map((hospital) => (
              <article key={hospital.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <HospitalPhoto photoName={hospital.photoName} name={hospital.name} attributions={hospital.photoAttributions} />
                <div className="space-y-3 p-5">
                  <div>
                    <h2 className="text-lg font-bold leading-snug text-slate-900">{hospital.name}</h2>
                    <p className="mt-1 text-xs font-medium text-emerald-700">{hospital.category}</p>
                  </div>
                  <p className="text-sm leading-6 text-slate-600">{hospital.address}</p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    {hospital.mapsUrl && <a href={hospital.mapsUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-emerald-700 hover:underline">View on Google Maps ↗</a>}
                    <button
                      type="button"
                      onClick={() => window.alert("Hospital discovery is connected. Doctor directories and live appointment slots require a hospital/provider data integration; no availability is being claimed yet.")}
                      className="text-sm font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Doctor directory — coming next
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <p className="text-xs leading-5 text-slate-500">Hospital search results and photos are provided by Google. Results can be incomplete or change over time. Confirm details directly with the hospital. Google Maps/Places attribution and usage terms apply.</p>
        </>
      )}
      <div className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
        Next step: connect hospital-specific doctor directories and verified appointment slots. A Google Places result alone does not prove that a hospital’s doctors or availability are connected.
        <span className="ml-2"><Link to="/appointments" className="font-semibold text-emerald-700 underline">View existing appointments</Link></span>
      </div>
    </div>
  );
}
