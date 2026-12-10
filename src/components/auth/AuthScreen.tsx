"use client";

import React, { useState } from "react";
import { SessionUser } from "@/types";
import { ShieldCheck, Lock, UserPlus, LogIn, BadgeCheck, MapPin, FileCheck2, Search } from "lucide-react";
import { TrackArnModal } from "@/components/applicant/TrackArnModal";

interface AuthScreenProps {
  onAuthenticated: (user: SessionUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [isTrackOpen, setIsTrackOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? { fullName, email, phone, password }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Authentication failed");
      }

      onAuthenticated(json.user);
    } catch (err: any) {
      setError(err.message || "Could not sign in");
    } finally {
      setSubmitting(false);
    }
  };

  const fillOfficerCredentials = () => {
    setMode("login");
    setError(null);
    setEmail("vikram.joshi@passport.gov.in");
    setPassword("Officer@2026");
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col">
      {/* Top Environment Strip */}
      <div className="bg-[#132B47] text-neutral-300 py-1.5 px-4 text-[11px]">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span>
              <span className="text-white font-medium">PassportAssist Portal</span> — Citizen Identity, Geo-Jurisdiction &amp; DigiLocker Workflow
            </span>
          </div>
          <span className="text-[10px] font-mono text-neutral-400 hidden sm:inline">
            HMAC Session Auth • Sandbox Prototype
          </span>
        </div>
      </div>

      {/* Main Two-Column Auth Layout */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Institutional Summary */}
          <div className="lg:col-span-6 space-y-6 pr-0 lg:pr-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[#132B47] text-white flex items-center justify-center font-bold text-xs tracking-tight">
                PA
              </div>
              <div>
                <div className="font-semibold text-neutral-900 text-base tracking-tight">
                  PassportAssist
                </div>
                <div className="text-[11px] text-neutral-500">
                  Citizen Application &amp; DigiLocker Verification
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight leading-snug">
                Sign in to manage your passport application from one workspace.
              </h1>
              <p className="text-xs text-neutral-600 leading-relaxed max-w-md">
                Create a private citizen account to fill your application, pin and verify your
                residential address &amp; local Police Station on the map, authorize DigiLocker
                records, and track RPO review steps.
              </p>
            </div>

            <div className="border border-neutral-200 rounded-lg bg-white divide-y divide-neutral-200 text-xs">
              <div className="p-3.5 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#132B47] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-neutral-900">
                    Map-Verified Residence &amp; Police Station
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Search or detect GPS coordinates and mark your exact nearby Thana/Police Station
                    on interactive &amp; Google Map views before submission.
                  </p>
                </div>
              </div>

              <div className="p-3.5 flex items-start gap-3">
                <FileCheck2 className="w-4 h-4 text-[#0B47A8] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-neutral-900">
                    Consent-Led DigiLocker KYC
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Fetches Aadhaar, Class X certificate, and PAN directly under your signed OAuth
                    consent without hardcoded sample citizens.
                  </p>
                </div>
              </div>

              <div className="p-3.5 flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-neutral-900">
                    Private Scoped Accounts &amp; Audit Chain
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Your applications, documents, notifications, and audit history remain strictly
                    scoped to your signed-in account.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sign In / Register Card */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-neutral-200 rounded-xl shadow-sm overflow-hidden">
              {/* Tabs */}
              <div className="grid grid-cols-2 border-b border-neutral-200 bg-neutral-50/70">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`py-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                    mode === "login"
                      ? "border-[#132B47] text-neutral-900 bg-white font-semibold"
                      : "border-transparent text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`py-3 text-xs font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                    mode === "register"
                      ? "border-[#132B47] text-neutral-900 bg-white font-semibold"
                      : "border-transparent text-neutral-500 hover:text-neutral-800"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create Citizen Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
                {error && (
                  <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                    {error}
                  </div>
                )}

                {mode === "register" && (
                  <>
                    <div>
                      <label className="block font-medium text-neutral-700 mb-1">
                        Full Legal Name
                      </label>
                      <input
                        required
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] text-neutral-900"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-neutral-700 mb-1">
                        Mobile Number
                      </label>
                      <input
                        required
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] text-neutral-900"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-medium text-neutral-700 mb-1">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] text-neutral-900"
                  />
                </div>

                <div>
                  <label className="block font-medium text-neutral-700 mb-1">
                    Password
                  </label>
                  <input
                    required
                    type="password"
                    minLength={mode === "register" ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "Minimum 6 characters" : "Enter password"}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-md focus:outline-none focus:border-[#132B47] text-neutral-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white font-medium text-xs transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {submitting
                    ? "Authenticating..."
                    : mode === "register"
                    ? "Create Account & Continue"
                    : "Sign In to Workspace"}
                </button>
              </form>

              {/* RPO Officer Portal + Quick ARN Tracker */}
              <div className="px-6 py-3.5 bg-neutral-50 border-t border-neutral-200 space-y-2 text-[11px]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <BadgeCheck className="w-3.5 h-3.5 text-[#132B47]" />
                    RPO Verification Officer?
                  </span>
                  <button
                    type="button"
                    onClick={fillOfficerCredentials}
                    className="font-medium text-[#132B47] hover:underline text-left sm:text-right"
                  >
                    Use Officer Login (vikram.joshi@passport.gov.in)
                  </button>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-200/70">
                  <span className="text-neutral-500">Quick ARN Status Check</span>
                  <button
                    type="button"
                    onClick={() => setIsTrackOpen(true)}
                    className="font-medium text-[#0B47A8] hover:underline inline-flex items-center gap-1"
                  >
                    <Search className="w-3 h-3" />
                    Track Application by ARN &amp; DOB
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <TrackArnModal isOpen={isTrackOpen} onClose={() => setIsTrackOpen(false)} />
    </div>
  );
};
