"use client";

import React from "react";
import { NotificationItem } from "@/types";
import { X, Bell, MessageSquare, Mail, CheckCheck } from "lucide-react";

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
}) => {
  if (!isOpen) return null;

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-neutral-950/35 backdrop-blur-xs flex justify-end animate-in fade-in duration-100">
      <div className="w-full max-w-sm bg-white h-full shadow-xl flex flex-col border-l border-neutral-200">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#132B47]" />
            <h3 className="font-semibold text-[13px] text-neutral-900 tracking-tight">Notifications</h3>
          </div>
          <div className="flex items-center gap-2">
            {hasUnread && (
              <button
                onClick={onMarkAllRead}
                className="text-[11px] font-medium text-[#132B47] hover:bg-neutral-100 inline-flex items-center gap-1 px-2 py-1 rounded-md transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-neutral-200">
          {notifications.length === 0 ? (
            <div className="text-center py-12 text-neutral-400 text-xs">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => {
              const isSms = n.channel === "SMS_SIMULATED";

              return (
                <div
                  key={n.id}
                  onClick={() => onMarkRead(n.id)}
                  className={`px-4 py-3 text-xs cursor-pointer transition-colors ${
                    n.read
                      ? "bg-white text-neutral-600 hover:bg-neutral-50/70"
                      : "bg-blue-50/30 border-l-2 border-l-[#132B47] text-neutral-900"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="flex items-center gap-1.5 font-semibold text-xs text-neutral-900">
                      {isSms ? (
                        <MessageSquare className="w-3.5 h-3.5 text-neutral-400" />
                      ) : (
                        <Mail className="w-3.5 h-3.5 text-neutral-400" />
                      )}
                      {n.title}
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400 tabular-nums">
                      {new Date(n.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <p className="text-[11px] text-neutral-600 leading-relaxed">{n.message}</p>

                  <div className="mt-1.5 text-[10px] text-neutral-400 flex justify-between font-mono">
                    <span>{n.recipient}</span>
                    <span>{n.channel.replace(/_SIMULATED/g, "")}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-neutral-50 border-t border-neutral-200 text-[11px] text-neutral-500 text-center">
          Dispatches alerts at key passport application milestones.
        </div>
      </div>
    </div>
  );
};
