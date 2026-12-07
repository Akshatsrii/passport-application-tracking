"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { PoliceStationCandidate } from "@/lib/geo/service";

interface LeafletMapCanvasProps {
  centerLat: number;
  centerLng: number;
  homePin: { lat: number; lng: number } | null;
  stations: PoliceStationCandidate[];
  selectedStation: PoliceStationCandidate | null;
  pinMode: "home" | "police";
  onMapClick: (lat: number, lng: number) => void;
  onSelectStation: (station: PoliceStationCandidate) => void;
}

export const LeafletMapCanvas: React.FC<LeafletMapCanvasProps> = ({
  centerLat,
  centerLng,
  homePin,
  stations,
  selectedStation,
  pinMode,
  onMapClick,
  onSelectStation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onMapClick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    };
    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [onMapClick, pinMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([centerLat, centerLng], Math.max(map.getZoom(), 13), { animate: true });
  }, [centerLat, centerLng]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (homePin) {
      const homeIcon = L.divIcon({
        className: "custom-home-pin",
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#132B47;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;font-family:sans-serif;">H</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      L.marker([homePin.lat, homePin.lng], { icon: homeIcon })
        .bindTooltip("Pinned Residence Location", { direction: "top" })
        .addTo(group);

      L.circle([homePin.lat, homePin.lng], {
        radius: 1500,
        color: "#132B47",
        weight: 1,
        opacity: 0.35,
        fillColor: "#132B47",
        fillOpacity: 0.05,
      }).addTo(group);
    }

    for (const ps of stations) {
      const isSelected = selectedStation?.id === ps.id;
      const psIcon = L.divIcon({
        className: "custom-ps-pin",
        html: `<div style="padding:2px 7px;border-radius:6px;background:${
          isSelected ? "#047857" : "#0B47A8"
        };color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);font-weight:700;font-size:10px;white-space:nowrap;font-family:sans-serif;">PS${
          isSelected ? " ✓" : ""
        }</div>`,
        iconSize: [38, 22],
        iconAnchor: [19, 11],
      });

      const marker = L.marker([ps.lat, ps.lng], { icon: psIcon })
        .bindTooltip(`${ps.name} (${ps.distanceKm} km)`, { direction: "top" })
        .addTo(group);

      marker.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        onSelectStation(ps);
      });
    }

    if (selectedStation && !stations.some((s) => s.id === selectedStation.id)) {
      const customPsIcon = L.divIcon({
        className: "custom-ps-pin",
        html: `<div style="padding:2px 7px;border-radius:6px;background:#047857;color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);font-weight:700;font-size:10px;white-space:nowrap;font-family:sans-serif;">PS ✓</div>`,
        iconSize: [40, 22],
        iconAnchor: [20, 11],
      });

      L.marker([selectedStation.lat, selectedStation.lng], { icon: customPsIcon })
        .bindTooltip(`${selectedStation.name} (${selectedStation.distanceKm} km)`, {
          direction: "top",
        })
        .addTo(group);
    }

    if (homePin && selectedStation) {
      L.polyline(
        [
          [homePin.lat, homePin.lng],
          [selectedStation.lat, selectedStation.lng],
        ],
        {
          color: "#047857",
          weight: 2,
          dashArray: "5, 6",
        }
      ).addTo(group);
    }
  }, [homePin, stations, selectedStation, onSelectStation]);

  return (
    <div
      ref={containerRef}
      className="w-full h-64 rounded-md border border-neutral-200 z-0"
      style={{ cursor: pinMode === "police" ? "crosshair" : "pointer" }}
    />
  );
};
