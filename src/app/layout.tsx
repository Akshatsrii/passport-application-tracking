import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PassportAssist — Application & Tracking with DigiLocker",
  description:
    "Consent-led passport application assistance workflow, DigiLocker verification, operator review console, and cryptographic audit trail.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F6F8FA] text-slate-900 font-sans antialiased selection:bg-blue-100 selection:text-blue-900">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
