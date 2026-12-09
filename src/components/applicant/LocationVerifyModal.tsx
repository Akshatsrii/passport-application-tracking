"use client";

import React, { useState } from "react";
import { X, MapPin } from "lucide-react";
import { PassportApplication } from "@/types";
import {
  LocationPoliceMapPicker,
  VerifiedGeoPayload,
} from "@/components/map/LocationPoliceMapPicker";
import { useToast } from "@/components/ui/Toast";

interface LocationVerifyModalProps {
  isOpen: boolean;
  application: PassportApplication;
  onClose: () => void;
  onVerifiedSaved: () => void;
}

export const LocationVerifyModal: React.FC<LocationVerifyModalProps> = ({
  isOpen,
  application,
  onClose,
  onVerifiedSaved,
}) => {
  const { showToast } = useToast();
  const [verifiedGeo, setVerifiedGeo] = useState<VerifiedGeoPayload | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSaveGeo = async (payload: VerifiedGeoPayload) => {
    setVerifiedGeo(payload);
    setSaving(true);
    try {
      const res = await fetch(`/api/applications/${application.id}/verify-location`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to save location verification");
      }

      showToast({
        type: "success",
        title: "Location & Police Station Verified",
        description: `${payload.policeStationName} (${payload.distanceKm} km from residence) locked to ${application.id}.`,
      });
      onVerifiedSaved();
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Verification Save Failed",
        description: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden border border-neutral-200 flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#132B47]" />
            <div>
              <h3 className="font-semibold text-sm text-neutral-900">
                Map-Verify Address &amp; Local Police Station
              </h3>
              <p className="text-xs text-neutral-500">
                Required before submitting {application.id} to Regional Passport Office.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          <LocationPoliceMapPicker
            initialAddress={application.profile.permanentAddress}
            initialGeo={application.geoVerification}
            onVerified={handleSaveGeo}
            onInvalidate={() => setVerifiedGeo(null)}
            isVerified={Boolean(verifiedGeo)}
          />
        </div>
      </div>
    </div>
  );
};
