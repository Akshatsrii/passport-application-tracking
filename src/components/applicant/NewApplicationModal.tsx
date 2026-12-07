"use client";

import React, { useState, useEffect } from "react";
import { X, Plus, ShieldCheck } from "lucide-react";
import { PassportApplication, PassportServiceType, SessionUser } from "@/types";
import { useToast } from "@/components/ui/Toast";
import {
  LocationPoliceMapPicker,
  VerifiedGeoPayload,
} from "@/components/map/LocationPoliceMapPicker";

interface NewApplicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (app: PassportApplication) => void;
  currentUser?: SessionUser | null;
}

export const NewApplicationModal: React.FC<NewApplicationModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  currentUser,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [serviceType, setServiceType] = useState<PassportServiceType>("FRESH_NORMAL");
  const [bookletType, setBookletType] = useState<"36_PAGES" | "60_PAGES">("36_PAGES");
  const [rpoLocation, setRpoLocation] = useState("RPO Delhi (R.K. Puram)");

  const [fullName, setFullName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER">("MALE");
  const [placeOfBirth, setPlaceOfBirth] = useState("");
  const [maritalStatus, setMaritalStatus] = useState<"SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED">("SINGLE");
  const [employmentType, setEmploymentType] = useState<"PRIVATE" | "GOVERNMENT" | "SELF_EMPLOYED" | "STUDENT" | "HOMEMAKER" | "OTHER">("PRIVATE");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");

  const [verifiedGeo, setVerifiedGeo] = useState<VerifiedGeoPayload | null>(null);

  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyRelation, setEmergencyRelation] = useState("Father");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [startInDraft, setStartInDraft] = useState(false);

  useEffect(() => {
    if (isOpen && currentUser) {
      if (!fullName) setFullName(currentUser.fullName);
      if (!email) setEmail(currentUser.email);
      if (!phone) setPhone(currentUser.phone);
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!verifiedGeo) {
      showToast({
        type: "error",
        title: "Location & Police Station Not Verified",
        description:
          "Please pin your home location, select a local Police Station on the map, and click 'Verify Location & Police Jurisdiction' first.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const cleanLast4 = aadhaarLast4.replace(/\D/g, "").slice(-4).padStart(4, "0");
      const maskedAadhaar = `XXXX-XXXX-${cleanLast4}`;

      const res = await fetch("/api/applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-actor-role": "APPLICANT",
          "idempotency-key": `create-app-${fullName.trim().toLowerCase()}-${Date.now()}`,
        },
        body: JSON.stringify({
          applicantId: currentUser?.id || `usr_${Date.now().toString().slice(-6)}`,
          serviceType,
          bookletType,
          rpoLocation,
          submitToDocumentsPending: !startInDraft,
          geoVerification: verifiedGeo,
          profile: {
            fullName,
            dateOfBirth,
            gender,
            placeOfBirth,
            maritalStatus,
            employmentType,
            email,
            phone,
            aadhaarNumberMasked: maskedAadhaar,
            permanentAddress: {
              street: verifiedGeo.street,
              city: verifiedGeo.city,
              state: verifiedGeo.state,
              pincode: verifiedGeo.pincode,
              policeStation: verifiedGeo.policeStationName,
            },
            emergencyContact: {
              name: emergencyName,
              relationship: emergencyRelation,
              phone: emergencyPhone,
            },
          },
        }),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "Failed to create application");
      }

      showToast({
        type: "success",
        title: `Application ${data.data.id} created`,
        description: `Geo-verified with ${verifiedGeo.policeStationName}. Ready for DigiLocker verification.`,
      });
      onCreated(data.data);
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Could not create application",
        description: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const cleanDigits = aadhaarLast4.replace(/\D/g, "");
  const previewMask = cleanDigits.length >= 4 ? `XXXX-XXXX-${cleanDigits.slice(-4)}` : "XXXX-XXXX-____";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden border border-neutral-200 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div>
            <h3 className="font-semibold text-sm text-neutral-900">New Passport Application</h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Complete demographics and verify your residence &amp; local Police Station directly on the map.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Service Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-neutral-700 mb-1">Service Type</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as PassportServiceType)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white focus:outline-none focus:border-[#132B47]"
              >
                <option value="FRESH_NORMAL">Fresh — Normal</option>
                <option value="FRESH_TATKAAL">Fresh — Tatkaal</option>
                <option value="REISSUE_NORMAL">Re-issue — Normal</option>
                <option value="REISSUE_TATKAAL">Re-issue — Tatkaal</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-neutral-700 mb-1">Booklet Pages</label>
              <select
                value={bookletType}
                onChange={(e) => setBookletType(e.target.value as "36_PAGES" | "60_PAGES")}
                className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white focus:outline-none focus:border-[#132B47]"
              >
                <option value="36_PAGES">36 Pages (Standard)</option>
                <option value="60_PAGES">60 Pages (Jumbo)</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-neutral-700 mb-1">Passport Office (RPO)</label>
              <select
                value={rpoLocation}
                onChange={(e) => setRpoLocation(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white focus:outline-none focus:border-[#132B47]"
              >
                <option value="RPO Delhi (R.K. Puram)">RPO Delhi (R.K. Puram)</option>
                <option value="RPO Mumbai (Worli)">RPO Mumbai (Worli)</option>
                <option value="RPO Bengaluru (Koramangala)">RPO Bengaluru (Koramangala)</option>
                <option value="RPO Lucknow (Gomti Nagar)">RPO Lucknow (Gomti Nagar)</option>
                <option value="RPO Ahmedabad (Gujarat)">RPO Ahmedabad (Gujarat)</option>
                <option value="RPO Hyderabad (Secunderabad)">RPO Hyderabad (Secunderabad)</option>
                <option value="RPO Chennai (Rayala Towers)">RPO Chennai (Rayala Towers)</option>
              </select>
            </div>
          </div>

          {/* Personal Info */}
          <div className="pt-3 border-t border-neutral-200 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Applicant Demographics
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-medium text-neutral-700 mb-1">Full Name (as per records)</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full legal name"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47]"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Date of Birth</label>
                <input
                  required
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Place of Birth</label>
                <input
                  required
                  type="text"
                  value={placeOfBirth}
                  onChange={(e) => setPlaceOfBirth(e.target.value)}
                  placeholder="City / Town"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Marital Status</label>
                <select
                  value={maritalStatus}
                  onChange={(e) => setMaritalStatus(e.target.value as any)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white"
                >
                  <option value="SINGLE">Single</option>
                  <option value="MARRIED">Married</option>
                  <option value="DIVORCED">Divorced</option>
                  <option value="WIDOWED">Widowed</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Employment</label>
                <select
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value as any)}
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md bg-white"
                >
                  <option value="PRIVATE">Private</option>
                  <option value="GOVERNMENT">Government</option>
                  <option value="SELF_EMPLOYED">Self-Employed</option>
                  <option value="STUDENT">Student</option>
                  <option value="HOMEMAKER">Homemaker</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Email Address</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Mobile Number</label>
                <input
                  required
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1 flex items-center justify-between">
                  <span>Aadhaar (Last 4 or Full)</span>
                  <span className="font-mono text-[10px] text-emerald-700">{previewMask}</span>
                </label>
                <input
                  required
                  type="text"
                  maxLength={14}
                  value={aadhaarLast4}
                  onChange={(e) => setAadhaarLast4(e.target.value)}
                  placeholder="Last 4 digits"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md font-mono"
                />
              </div>
            </div>
          </div>

          {/* Interactive Map Location & Police Station Verification */}
          <div className="pt-3 border-t border-neutral-200">
            <LocationPoliceMapPicker
              onVerified={(payload) => setVerifiedGeo(payload)}
              onInvalidate={() => setVerifiedGeo(null)}
              isVerified={Boolean(verifiedGeo)}
            />
          </div>

          {/* Emergency Contact */}
          <div className="pt-3 border-t border-neutral-200 space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Emergency Contact
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Contact Name</label>
                <input
                  required
                  type="text"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Relationship</label>
                <input
                  required
                  type="text"
                  value={emergencyRelation}
                  onChange={(e) => setEmergencyRelation(e.target.value)}
                  placeholder="Father / Mother / Spouse"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Contact Phone</label>
                <input
                  required
                  type="text"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="+91 98110 12345"
                  className="w-full px-3 py-2 border border-neutral-200 rounded-md"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-600 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={startInDraft}
              onChange={(e) => setStartInDraft(e.target.checked)}
              className="rounded border-neutral-300 text-[#132B47]"
            />
            <span>Save as Draft first (keep in DRAFT state before proceeding to Document Checklist)</span>
          </label>

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {verifiedGeo
                  ? `Map verified (${verifiedGeo.policeStationName})`
                  : "Map & Police Station verification required"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md text-xs font-medium text-neutral-600 hover:bg-neutral-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !verifiedGeo}
                className="px-4 py-2 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                {submitting ? "Creating..." : "Create Application"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
