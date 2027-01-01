import L from "leaflet";
import "leaflet/dist/leaflet.css";
import * as React from "react";
import { Input } from "@/shared/Input";
import { IconMapPin, IconSearch } from "@/shared/icons";
import { type NominatimResult, searchAddress } from "./service";
import { parseCoordPair } from "./types";

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456];
const OSM_TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function isDarkMode(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("dark");
}

function pinIcon() {
  return L.divIcon({
    className: "",
    html: `<span style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:var(--accent);border:3px solid var(--elevated);box-shadow:0 6px 18px rgba(0,0,0,0.22);transform:translate(-50%,-100%);position:relative;"><span style="width:8px;height:8px;border-radius:9999px;background:var(--on-accent);"></span></span>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function LocationMapPicker({
  lat,
  lng,
  address,
  city,
  onCoordsChange,
  onAddressPick,
}: {
  lat: string;
  lng: string;
  address: string;
  city: string;
  onCoordsChange: (lat: string, lng: string) => void;
  onAddressPick?: (displayName: string) => void;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markerRef = React.useRef<L.Marker | null>(null);

  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [results, setResults] = React.useState<NominatimResult[]>([]);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [dark, setDark] = React.useState(isDarkMode);
  const pair = React.useMemo(() => parseCoordPair(lat, lng), [lat, lng]);
  const onCoordsChangeRef = React.useRef(onCoordsChange);
  onCoordsChangeRef.current = onCoordsChange;
  const initPairRef = React.useRef(pair);

  React.useEffect(() => {
    const obs = new MutationObserver(() => setDark(isDarkMode()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initPair = initPairRef.current;
    const initCenter: [number, number] =
      initPair.valid && !initPair.empty && initPair.lat !== undefined && initPair.lng !== undefined
        ? [initPair.lat, initPair.lng]
        : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initCenter,
      zoom: initPair.empty ? 12 : 16,
      zoomControl: true,
      attributionControl: true,
    });
    L.tileLayer(OSM_TILE, {
      maxZoom: 19,
      attribution: OSM_ATTR,
    }).addTo(map);

    const marker = L.marker(initCenter, { draggable: true, icon: pinIcon() });
    if (!initPair.empty && initPair.valid) marker.addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onCoordsChangeRef.current(pos.lat.toFixed(6), pos.lng.toFixed(6));
    });
    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!map.hasLayer(marker)) marker.addTo(map);
      marker.setLatLng(e.latlng);
      onCoordsChangeRef.current(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const pane = mapRef.current?.getPane("tilePane");
    if (!pane) return;
    pane.style.filter = dark
      ? "invert(1) hue-rotate(180deg) brightness(0.92) contrast(0.9)"
      : "saturate(0.75) contrast(0.95) brightness(1.03)";
  }, [dark]);

  React.useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    if (!pair.valid || pair.empty || pair.lat === undefined || pair.lng === undefined) return;
    const next: [number, number] = [pair.lat, pair.lng];
    if (!map.hasLayer(marker)) marker.addTo(map);
    const cur = marker.getLatLng();
    if (Math.abs(cur.lat - next[0]) > 1e-6 || Math.abs(cur.lng - next[1]) > 1e-6) {
      marker.setLatLng(next);
      map.setView(next, Math.max(map.getZoom(), 15), { animate: true });
    }
  }, [pair.empty, pair.valid, pair.lat, pair.lng]);

  async function runSearch(text?: string) {
    const target = (text ?? query).trim() || [address, city].filter(Boolean).join(", ").trim();
    if (target.length < 3) {
      setSearchError("Ketik minimal 3 karakter alamat.");
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const hits = await searchAddress(target);
      setResults(hits);
      if (hits.length === 0) setSearchError("Alamat tidak ditemukan. Geser pin manual di peta.");
    } catch {
      setSearchError("Pencarian lokasi gagal terhubung. Anda tetap bisa mengisi koordinat manual.");
    } finally {
      setSearching(false);
    }
  }

  function pickResult(hit: NominatimResult) {
    const nextLat = Number(hit.lat);
    const nextLng = Number(hit.lon);
    if (!Number.isFinite(nextLat) || !Number.isFinite(nextLng)) return;
    onCoordsChange(nextLat.toFixed(6), nextLng.toFixed(6));
    if (onAddressPick && !address.trim()) onAddressPick(hit.display_name);
    setResults([]);
    setQuery(hit.display_name);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runSearch();
              }
            }}
            placeholder="Cari jalan, gedung, atau area…"
            aria-label="Cari lokasi di peta"
            className="pr-9"
          />
          <IconSearch
            size={15}
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-inkMuted"
          />
        </div>
        <button
          type="button"
          onClick={() => void runSearch()}
          disabled={searching}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-hairline bg-surface px-4 text-[13px] font-semibold text-inkPrimary transition hover:bg-subtle disabled:opacity-60 dark:border-darkHairline dark:bg-darkCard dark:text-darkInk"
        >
          <IconMapPin size={14} />
          {searching ? "Mencari…" : "Cari titik"}
        </button>
      </div>

      {results.length > 0 ? (
        <ul className="max-h-44 overflow-auto rounded-2xl border border-hairline bg-surface p-1.5 shadow-sm dark:border-darkHairline dark:bg-darkCard">
          {results.map((hit) => (
            <li key={hit.place_id}>
              <button
                type="button"
                onClick={() => pickResult(hit)}
                className="flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-[12px] text-inkPrimary transition hover:bg-subtle dark:text-darkInk dark:hover:bg-darkSubtle"
              >
                <IconMapPin size={14} className="mt-0.5 shrink-0 text-tealAccent" />
                <span>{hit.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {searchError ? (
        <p className="text-[12px] text-inkSecondary dark:text-darkSecondary">{searchError}</p>
      ) : null}

      <div className="relative overflow-hidden rounded-[22px] border border-hairline dark:border-darkHairline">
        <div ref={containerRef} className="h-[300px] w-full bg-subtle dark:bg-darkSubtle" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] rounded-full border border-hairline bg-surface/90 px-2.5 py-1 text-[11px] font-medium text-inkSecondary backdrop-blur dark:border-darkHairline dark:bg-darkCard/90 dark:text-darkSecondary">
          Klik peta atau geser pin untuk menyesuaikan titik
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="site-setup-lat"
            className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
          >
            Latitude (-90 s/d 90)
          </label>
          <Input
            id="site-setup-lat"
            value={lat}
            onChange={(e) => onCoordsChange(e.target.value, lng)}
            placeholder="-6.208800"
            inputMode="decimal"
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor="site-setup-lng"
            className="block text-[12px] font-medium text-inkSecondary dark:text-darkSecondary"
          >
            Longitude (-180 s/d 180)
          </label>
          <Input
            id="site-setup-lng"
            value={lng}
            onChange={(e) => onCoordsChange(lat, e.target.value)}
            placeholder="106.845600"
            inputMode="decimal"
          />
        </div>
      </div>

      {!pair.valid && pair.error ? <p className="text-[12px] text-danger">{pair.error}</p> : null}
    </div>
  );
}
