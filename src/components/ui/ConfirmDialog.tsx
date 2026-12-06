"use client";

import React from "react";
import { AlertTriangle, X } from "lucide-react";

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-sm w-full overflow-hidden border border-neutral-200 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-8 h-8 rounded-md border flex items-center justify-center shrink-0 ${
              destructive
                ? "bg-rose-50 border-rose-200 text-rose-600"
                : "bg-neutral-50 border-neutral-200 text-neutral-700"
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
            <p className="text-xs text-neutral-600 mt-1 leading-relaxed">{description}</p>
          </div>
          <button onClick={onCancel} className="text-neutral-400 hover:text-neutral-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-3.5 py-1.5 rounded-md border border-neutral-200 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium text-white transition-colors disabled:opacity-50 ${
              destructive ? "bg-rose-600 hover:bg-rose-700" : "bg-[#132B47] hover:bg-[#1B3B61]"
            }`}
          >
            {isLoading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
