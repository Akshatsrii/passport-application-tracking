"use client";

import React, { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Search,
  LocateFixed,
  MapPin,
  Shield,
  ExternalLink,
  CheckCircle2,
  Loader2,
  Navigation,
} from "lucide-react";
import type { GeoSearchCandidate, PoliceStationCandidate } from "@/lib/geo/service";
import type { GeoVerificationRecord } from "@/types";

const LeafletMapCanvas = dynamic(
  () => import("./LeafletMapCanvas").then((mod) => mod.LeafletMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-64 rounded-md border border-neutral-200 bg-neutral-100 flex items-center justify-center text-xs text-neutral-500">
        Loading interactive map...
      </div>
    ),
  }
);

export interface VerifiedGeoPayload {
  applicantLat: number;
  applicantLng: number;
  formattedAddress: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  policeStationName: string;
  policeStationAddress: string;
  policeStationLat: number;
  policeStationLng: number;
  distanceKm: number;
  source: "GPS" | "MAP_PIN" | "ADDRESS_SEARCH";
}

interface LocationPoliceMapPickerProps {
  initialAddress?: {
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
    policeStation?: string;
  };
  initialGeo?: GeoVerificationRecord;
  onVerified: (payload: VerifiedGeoPayload) => void;
  onInvalidate?: () => void;
  isVerified: boolean;
}

function calcKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export const LocationPoliceMapPicker: React.FC<LocationPoliceMapPickerProps> = ({
  initialAddress,
  initialGeo,
  onVerified,
  onInvalidate,
  isVerified,
}) => {
  const [searchText, setSearchText] = useState(
    initialGeo?.formattedAddress ||
      [initialAddress?.street, initialAddress?.city].filter(Boolean).join(", ")
  );
  const [searchResults, setSearchResults] = useState<GeoSearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [loadingStations, setLoadingStations] = useState(false);

  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: initialGeo?.applicantLat ?? 28.6139,
    lng: initialGeo?.applicantLng ?? 77.209,
  });
  const [homePin, setHomePin] = useState<{ lat: number; lng: number } | null>(
    initialGeo ? { lat: initialGeo.applicantLat, lng: initialGeo.applicantLng } : null
  );
  const [pinSource, setPinSource] = useState<"GPS" | "MAP_PIN" | "ADDRESS_SEARCH">(
    initialGeo?.source || "ADDRESS_SEARCH"
  );
  const [pinMode, setPinMode] = useState<"home" | "police">("home");
  const [mapView, setMapView] = useState<"interactive" | "google_embed">("interactive");

  const [street, setStreet] = useState(initialAddress?.street || "");
  const [city, setCity] = useState(initialGeo?.city || initialAddress?.city || "");
  const [stateName, setStateName] = useState(initialGeo?.state || initialAddress?.state || "");
  const [pincode, setPincode] = useState(initialGeo?.pincode || initialAddress?.pincode || "");
  const [formattedAddress, setFormattedAddress] = useState(initialGeo?.formattedAddress || "");

  const [stations, setStations] = useState<PoliceStationCandidate[]>([]);
  const [selectedStation, setSelectedStation] = useState<PoliceStationCandidate | null>(
    initialGeo
      ? {
          id: "ps-existing",
          name: initialGeo.policeStationName,
          address: initialGeo.policeStationAddress,
          city: initialGeo.city,
          state: initialGeo.state,
          pincode: initialGeo.pincode,
          lat: initialGeo.policeStationLat,
          lng: initialGeo.policeStationLng,
          distanceKm: initialGeo.distanceKm,
          source: "OSM_OVERPASS",
        }
      : null
  );
  const [customPsName, setCustomPsName] = useState("");
  const [geoError, setGeoError] = useState<string | null>(null);

  const fetchPoliceStationsForCoords = useCallback(
    async (lat: number, lng: number, cCity = "", cState = "", cPin = "") => {
      setLoadingStations(true);
      try {
        const res = await fetch(
          `/api/geo/police-stations?lat=${lat}&lng=${lng}&city=${encodeURIComponent(
            cCity
          )}&state=${encodeURIComponent(cState)}&pincode=${encodeURIComponent(cPin)}`
        );
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setStations(json.data);
          if (json.data.length > 0) {
            setSelectedStation(json.data[0]);
          }
        }
      } catch {
        setGeoError("Could not query nearby police stations.");
      } finally {
        setLoadingStations(false);
      }
    },
    []
  );

  const selectResidencePoint = useCallback(
    async (
      lat: number,
      lng: number,
      source: "GPS" | "MAP_PIN" | "ADDRESS_SEARCH",
      knownCandidate?: GeoSearchCandidate
    ) => {
      setGeoError(null);
      onInvalidate?.();
      setHomePin({ lat, lng });
      setMapCenter({ lat, lng });
      setPinSource(source);

      if (knownCandidate) {
        setStreet(knownCandidate.street);
        setCity(knownCandidate.city);
        setStateName(knownCandidate.state);
        setPincode(knownCandidate.pincode);
        setFormattedAddress(knownCandidate.displayName);
        await fetchPoliceStationsForCoords(
          lat,
          lng,
          knownCandidate.city,
          knownCandidate.state,
          knownCandidate.pincode
        );
        return;
      }

      try {
        const res = await fetch(`/api/geo/search?lat=${lat}&lng=${lng}`);
        const json = await res.json();
        const rev: GeoSearchCandidate | undefined = json.data?.[0];
        if (rev) {
          setStreet(rev.street);
          setCity(rev.city);
          setStateName(rev.state);
          setPincode(rev.pincode);
          setFormattedAddress(rev.displayName);
          await fetchPoliceStationsForCoords(lat, lng, rev.city, rev.state, rev.pincode);
          return;
        }
      } catch {
        // Fallback below
      }
      await fetchPoliceStationsForCoords(lat, lng, city, stateName, pincode);
    },
    [city, stateName, pincode, fetchPoliceStationsForCoords, onInvalidate]
  );

  const handleSearch = async () => {
    if (!searchText.trim()) return;
    setSearching(true);
    setGeoError(null);
    try {
      const res = await fetch(`/api/geo/search?q=${encodeURIComponent(searchText.trim())}`);
      const json = await res.json();
      if (json.success) {
        setSearchResults(json.data || []);
        if ((json.data || []).length === 1) {
          const only = json.data[0];
          await selectResidencePoint(only.lat, only.lng, "ADDRESS_SEARCH", only);
          setSearchResults([]);
        }
      }
    } catch {
      setGeoError("Location search failed. You can click on the map directly.");
    } finally {
      setSearching(false);
    }
  };

  const handleDetectGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Browser geolocation is unavailable. Please search or click on the map.");
      return;
    }
    setDetectingGps(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        await selectResidencePoint(lat, lng, "GPS");
        setDetectingGps(false);
      },
      () => {
        setDetectingGps(false);
        setGeoError("GPS permission denied or unavailable. Type your address above or click the map.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMapClick = useCallback(
    async (lat: number, lng: number) => {
      onInvalidate?.();
      if (pinMode === "home") {
        await selectResidencePoint(lat, lng, "MAP_PIN");
      } else {
        const dist = homePin ? calcKm(homePin.lat, homePin.lng, lat, lng) : 0;
        const customStation: PoliceStationCandidate = {
          id: `ps-custom-${Date.now()}`,
          name: customPsName.trim() || `${city || "Local"} Map-Pinned Police Station`,
          address: `Marked at (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          city: city || "Local",
          state: stateName || "",
          pincode: pincode || "",
          lat,
          lng,
          distanceKm: dist,
          source: "MAP_CUSTOM_PIN",
        };
        setSelectedStation(customStation);
        setPinMode("home");
      }
    },
    [pinMode, homePin, customPsName, city, stateName, pincode, selectResidencePoint, onInvalidate]
  );

  const handleLockVerification = () => {
    if (!homePin) {
      setGeoError("First search, detect GPS, or click the map to pin your residence location.");
      return;
    }
    if (!selectedStation) {
      setGeoError("Select a nearby Police Station from the map or mark one on the map.");
      return;
    }
    const cleanPin = pincode.replace(/\D/g, "").slice(0, 6);
    if (cleanPin.length !== 6) {
      setGeoError("Please ensure a valid 6-digit PIN code is present for police jurisdiction.");
      return;
    }
    if (!city.trim() || !stateName.trim()) {
      setGeoError("City and State are required from your pinned address.");
      return;
    }

    setGeoError(null);
    onVerified({
      applicantLat: homePin.lat,
      applicantLng: homePin.lng,
      formattedAddress: formattedAddress || `${street}, ${city}, ${stateName} ${cleanPin}`,
      street: street.trim() || `${city} Verified Residence`,
      city: city.trim(),
      state: stateName.trim(),
      pincode: cleanPin,
      policeStationName: selectedStation.name,
      policeStationAddress: selectedStation.address,
      policeStationLat: selectedStation.lat,
      policeStationLng: selectedStation.lng,
      distanceKm: homePin
        ? calcKm(homePin.lat, homePin.lng, selectedStation.lat, selectedStation.lng)
        : selectedStation.distanceKm,
      source: pinSource,
    });
  };

  const googleMapsRouteUrl =
    homePin && selectedStation
      ? `https://www.google.com/maps/dir/?api=1&origin=${homePin.lat},${homePin.lng}&destination=${selectedStation.lat},${selectedStation.lng}`
      : homePin
      ? `https://www.google.com/maps/search/?api=1&query=${homePin.lat},${homePin.lng}`
      : null;

  const googleEmbedQuery = homePin
    ? `${homePin.lat},${homePin.lng}`
    : `${mapCenter.lat},${mapCenter.lng}`;

  return (
    <div className="border border-neutral-200 rounded-lg bg-neutral-50/70 p-4 space-y-3 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="font-semibold text-neutral-900 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#132B47]" />
            Address &amp; Local Police Station Map Verification
          </h4>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Search any location or use GPS, mark your residence &amp; Police Station on the map, and verify jurisdiction.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMapView("interactive")}
            className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
              mapView === "interactive"
                ? "bg-[#132B47] text-white border-[#132B47]"
                : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            Interactive Pin Map
          </button>
          <button
            type="button"
            onClick={() => setMapView("google_embed")}
            className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
              mapView === "google_embed"
                ? "bg-[#132B47] text-white border-[#132B47]"
                : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            Google Maps View
          </button>
        </div>
      </div>

      {/* Search + GPS Controls */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Type address, area, city, or PIN code..."
            className="w-full pl-8 pr-3 py-2 bg-white border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] text-xs"
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching}
          className="px-3 py-2 rounded-md bg-white border border-neutral-200 hover:bg-neutral-100 text-neutral-800 font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          Find on Map
        </button>
        <button
          type="button"
          onClick={handleDetectGps}
          disabled={detectingGps}
          className="px-3 py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          {detectingGps ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5" />}
          Use My Location
        </button>
      </div>

      {/* Dropdown Search Suggestions */}
      {searchResults.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-md divide-y divide-neutral-100 max-h-40 overflow-y-auto">
          {searchResults.map((item, idx) => (
            <button
              key={`${item.lat}-${item.lng}-${idx}`}
              type="button"
              onClick={async () => {
                setSearchText(item.displayName);
                setSearchResults([]);
                await selectResidencePoint(item.lat, item.lng, "ADDRESS_SEARCH", item);
              }}
              className="w-full px-3 py-2 text-left hover:bg-neutral-50 flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="text-neutral-800 truncate">{item.displayName}</span>
              <span className="font-mono text-[10px] text-neutral-400 shrink-0">
                {item.pincode}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Interactive Pin Mode Bar */}
      {mapView === "interactive" && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-500">Click map to drop:</span>
            <button
              type="button"
              onClick={() => setPinMode("home")}
              className={`px-2 py-0.5 rounded border font-medium ${
                pinMode === "home"
                  ? "bg-[#132B47] text-white border-[#132B47]"
                  : "bg-white text-neutral-600 border-neutral-200"
              }`}
            >
              Residence Pin (H)
            </button>
            <button
              type="button"
              onClick={() => setPinMode("police")}
              className={`px-2 py-0.5 rounded border font-medium ${
                pinMode === "police"
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-white text-neutral-600 border-neutral-200"
              }`}
            >
              Police Station Pin (PS)
            </button>
          </div>
          {googleMapsRouteUrl && (
            <a
              href={googleMapsRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#0B47A8] hover:underline inline-flex items-center gap-1 font-medium"
            >
              <ExternalLink className="w-3 h-3" />
              Open Route in Google Maps
            </a>
          )}
        </div>
      )}

      {/* Map Viewport */}
      {mapView === "interactive" ? (
        <LeafletMapCanvas
          centerLat={mapCenter.lat}
          centerLng={mapCenter.lng}
          homePin={homePin}
          stations={stations}
          selectedStation={selectedStation}
          pinMode={pinMode}
          onMapClick={handleMapClick}
          onSelectStation={(ps) => {
            onInvalidate?.();
            setSelectedStation(ps);
          }}
        />
      ) : (
        <div className="space-y-1.5">
          <iframe
            title="Google Maps Residence & Police Station View"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(googleEmbedQuery)}&z=15&output=embed`}
            className="w-full h-64 rounded-md border border-neutral-200 bg-white"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          {selectedStation && (
            <div className="flex items-center justify-between text-[11px] text-neutral-600 bg-white px-3 py-1.5 rounded border border-neutral-200">
              <span>
                Selected Police Station: <strong className="text-neutral-900">{selectedStation.name}</strong> ({selectedStation.distanceKm} km away)
              </span>
              {googleMapsRouteUrl && (
                <a
                  href={googleMapsRouteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0B47A8] hover:underline inline-flex items-center gap-1 font-medium"
                >
                  Open Directions <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Nearby Police Stations Discovered on Map */}
      {homePin && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Nearby Police Stations Marked on Map
            </span>
            {loadingStations && (
              <span className="text-[11px] text-neutral-500 inline-flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Finding nearby PS...
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
            {stations.map((ps) => {
              const isSelected = selectedStation?.id === ps.id;
              return (
                <button
                  key={ps.id}
                  type="button"
                  onClick={() => {
                    onInvalidate?.();
                    setSelectedStation(ps);
                    setMapCenter({ lat: ps.lat, lng: ps.lng });
                  }}
                  className={`p-2 rounded-md border text-left transition-colors ${
                    isSelected
                      ? "bg-emerald-50/70 border-emerald-500 text-neutral-900"
                      : "bg-white border-neutral-200 hover:bg-neutral-50 text-neutral-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[11px] truncate flex items-center gap-1">
                      <Shield className="w-3 h-3 text-[#0B47A8] shrink-0" />
                      {ps.name}
                    </span>
                    <span className="font-mono text-[10px] text-neutral-500 shrink-0 tabular-nums">
                      {ps.distanceKm} km
                    </span>
                  </div>
                  <div className="text-[10px] text-neutral-500 truncate mt-0.5">
                    {ps.address}
                  </div>
                </button>
              );
            })}
          </div>

          {pinMode === "police" && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customPsName}
                onChange={(e) => setCustomPsName(e.target.value)}
                placeholder="Optional: Police Station name before clicking map..."
                className="flex-1 px-2.5 py-1.5 bg-white border border-neutral-200 rounded text-[11px]"
              />
            </div>
          )}
        </div>
      )}

      {/* Auto-populated Address Fields from Map (Read-mostly + House No editable) */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-neutral-200">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-neutral-700 mb-1">
            House / Street (from Map Pin)
          </label>
          <input
            type="text"
            value={street}
            onChange={(e) => {
              onInvalidate?.();
              setStreet(e.target.value);
            }}
            placeholder="Search or click map to fill street"
            className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-neutral-700 mb-1">City</label>
          <input
            type="text"
            value={city}
            onChange={(e) => {
              onInvalidate?.();
              setCity(e.target.value);
            }}
            placeholder="Auto-filled from map"
            className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-neutral-700 mb-1">PIN Code</label>
          <input
            type="text"
            maxLength={6}
            value={pincode}
            onChange={(e) => {
              onInvalidate?.();
              setPincode(e.target.value.replace(/\D/g, ""));
            }}
            placeholder="6-digit PIN"
            className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded text-xs font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-neutral-700 mb-1">State</label>
          <input
            type="text"
            value={stateName}
            onChange={(e) => {
              onInvalidate?.();
              setStateName(e.target.value);
            }}
            placeholder="Auto-filled from map"
            className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-neutral-700 mb-1">
            Marked Police Station (Map Selected)
          </label>
          <div className="px-2.5 py-1.5 bg-neutral-100 border border-neutral-200 rounded text-xs text-neutral-800 flex items-center justify-between gap-2">
            <span className="truncate font-medium">
              {selectedStation ? selectedStation.name : "Select on map above"}
            </span>
            {selectedStation && homePin && (
              <span className="font-mono text-[10px] text-emerald-700 shrink-0 tabular-nums">
                {calcKm(homePin.lat, homePin.lng, selectedStation.lat, selectedStation.lng)} km
              </span>
            )}
          </div>
        </div>
      </div>

      {geoError && (
        <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
          {geoError}
        </div>
      )}

      {/* Verify Location & Police Jurisdiction Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-neutral-200">
        <div className="text-[11px] text-neutral-500 font-mono tabular-nums">
          {homePin
            ? `Residence: ${homePin.lat.toFixed(4)}, ${homePin.lng.toFixed(4)}`
            : "Pin residence on map first"}
        </div>

        <button
          type="button"
          onClick={handleLockVerification}
          className={`px-3.5 py-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
            isVerified
              ? "bg-emerald-700 text-white"
              : "bg-[#132B47] hover:bg-[#1B3B61] text-white"
          }`}
        >
          {isVerified ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Location &amp; Police Station Verified
            </>
          ) : (
            <>
              <Navigation className="w-3.5 h-3.5" />
              Verify Location &amp; Police Jurisdiction
            </>
          )}
        </button>
      </div>
    </div>
  );
};
