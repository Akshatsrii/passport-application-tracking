import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

const inter = Inter({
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
  title: "PassportAssist — Application Workflow & DigiLocker Verification",
  description:
    "Consent-led passport application assistance workflow, DigiLocker verification, operator audit console, and cryptographic ledger.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F9FAFB] text-neutral-900 font-sans antialiased selection:bg-blue-100 selection:text-blue-950">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
