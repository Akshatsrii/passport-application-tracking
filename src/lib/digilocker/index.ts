import { getDigiLockerConfig } from "@/lib/integrations/config";
import { digiLockerAdapter as mockDigiLockerAdapter } from "./mock-adapter";
import { liveMeriPehchaanAdapter } from "./live-adapter";
import { IDigiLockerAdapter } from "./types";

export function getActiveDigiLockerAdapter(): {
  isLive: boolean;
  adapter: IDigiLockerAdapter;
} {
  const cfg = getDigiLockerConfig();
  if (cfg.isConfigured) {
    return { isLive: true, adapter: liveMeriPehchaanAdapter };
  }
  return { isLive: false, adapter: mockDigiLockerAdapter };
}

export { mockDigiLockerAdapter, liveMeriPehchaanAdapter };
