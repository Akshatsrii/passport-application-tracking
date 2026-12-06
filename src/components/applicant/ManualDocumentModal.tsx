"use client";

import React, { useState } from "react";
import { X, UploadCloud, Shield } from "lucide-react";
import { DocumentType } from "@/types";
import { useToast } from "@/components/ui/Toast";

interface ManualDocumentModalProps {
  isOpen: boolean;
  applicationId: string;
  onClose: () => void;
  onUploaded: () => void;
}

export const ManualDocumentModal: React.FC<ManualDocumentModalProps> = ({
  isOpen,
  applicationId,
  onClose,
  onUploaded,
}) => {
  const { showToast } = useToast();
  const [documentType, setDocumentType] = useState<DocumentType>("ELECTRICITY_BILL");
  const [title, setTitle] = useState("Present Address Electricity Bill");
  const [issuer, setIssuer] = useState("BSES / State Power Discom");
  const [documentNumber, setDocumentNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      const res = await fetch(`/api/applications/${applicationId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentType,
          title,
          issuer,
          documentNumber,
          notes,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      showToast({
        type: "success",
        title: "Supplementary document attached",
        description: "SHA-256 digest computed and logged to the audit ledger.",
      });
      onUploaded();
      onClose();
    } catch (err: any) {
      showToast({
        type: "error",
        title: "Attachment failed",
        description: err.message,
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-neutral-200">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50">
          <div>
            <h3 className="font-semibold text-sm text-neutral-900">Attach Supplementary Proof</h3>
            <p className="text-[11px] text-neutral-500">
              Supporting document metadata for operator verification
            </p>
          </div>
          <button onClick={onClose} className="p-1 text-neutral-400 hover:text-neutral-700 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Document Category</label>
            <select
              value={documentType}
              onChange={(e) => {
                const val = e.target.value as DocumentType;
                setDocumentType(val);
                if (val === "DRIVING_LICENSE") {
                  setTitle("Driving License (Address & ID Proof)");
                  setIssuer("Parivahan / Regional Transport Office");
                } else if (val === "PAN_CARD") {
                  setTitle("PAN Card Copy");
                  setIssuer("Income Tax Department");
                } else if (val === "ELECTRICITY_BILL") {
                  setTitle("Present Address Utility Bill");
                  setIssuer("State Electricity Distribution Co.");
                } else {
                  setTitle("Supplementary Verification Record");
                }
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ELECTRICITY_BILL">Electricity / Utility Bill</option>
              <option value="DRIVING_LICENSE">Driving License</option>
              <option value="PAN_CARD">PAN Card</option>
              <option value="CLASS_X_CERTIFICATE">Class X / Birth Certificate</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Document Title</label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Issuing Authority</label>
              <input
                required
                type="text"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Reference / Doc No.</label>
              <input
                required
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="e.g. DL-04201500912"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Applicant Clarification Note</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note for the verification officer (e.g. Gazette/affidavit supporting middle name)"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center gap-2.5 text-[11px] text-slate-600">
            <Shield className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              Reference number is masked (last 4 visible) and fingerprinted with SHA-256. No raw credentials stored.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2 bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              {uploading ? "Attaching..." : "Attach Document"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
