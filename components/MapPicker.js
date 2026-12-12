"use client";
import { useEffect, useRef, useState } from "react";
import { IconMapPin, IconCheck, IconClose } from "@/components/Icons";

const DEFAULT = { lat: 9.005401, lng: 38.763611 }; // Addis Ababa center

export default function MapPicker({ initial, onConfirm, onClose }) {
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const mapObjRef = useRef(null);
  const [pos, setPos] = useState(initial || DEFAULT);

  useEffect(() => {
    let L;
    async function init() {
      L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");

      // Fix default icon paths broken by webpack
      delete L.Icon.Default.prototype._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      if (mapObjRef.current) return;
      const map = L.map(mapRef.current).setView([pos.lat, pos.lng], 15);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const marker = L.marker([pos.lat, pos.lng], { draggable: true }).addTo(map);
      marker.on("dragend", (e) => {
        const { lat, lng } = e.target.getLatLng();
        setPos({ lat, lng });
      });
      map.on("click", (e) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        setPos({ lat, lng });
      });

      markerRef.current = marker;
      mapObjRef.current = map;
    }
    init();
    return () => { if (mapObjRef.current) { mapObjRef.current.remove(); mapObjRef.current = null; } };
  }, []);

  return (
    <div className="map-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="map-modal">
        <div className="map-modal-head">
          <strong><IconMapPin size={16} /> ቦታ ይምረጡ — Pin your delivery location</strong>
          <button type="button" onClick={onClose} className="x" aria-label="Close"><IconClose size={16} /></button>
        </div>
        <div ref={mapRef} className="map-container" />
        <div className="map-modal-foot">
          <small>{pos.lat.toFixed(6)}, {pos.lng.toFixed(6)}</small>
          <button type="button" className="btn" onClick={() => onConfirm(pos.lat, pos.lng)}>
            <IconCheck size={15} /> Confirm Location
          </button>
        </div>
      </div>
    </div>
  );
}
