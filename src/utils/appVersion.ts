export const CURRENT_APP_VERSION = "1.0.0";
export const LOCAL_VERSION_STORAGE_KEY = "aiss_app_version_v1";

export interface RemoteVersionManifest {
  version: string;
  sizeMB: number;
  forcePrompt?: boolean;
  downloadUrl?: string;
  releaseNotes?: string[] | string;
}

function parseSemverParts(version: string): number[] {
  const cleaned = version.trim().replace(/^v/i, "").split("-")[0];
  return cleaned
    .split(".")
    .map((part) => {
      const parsed = Number.parseInt(part, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    });
}

/**
 * Compares two semantic version strings (e.g., "1.2.0" vs "1.0.0").
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function getEffectiveLocalVersion(): string {
  try {
    const stored = window.localStorage.getItem(LOCAL_VERSION_STORAGE_KEY);
    if (!stored) {
      window.localStorage.setItem(LOCAL_VERSION_STORAGE_KEY, CURRENT_APP_VERSION);
      return CURRENT_APP_VERSION;
    }
    if (compareSemver(CURRENT_APP_VERSION, stored) > 0) {
      window.localStorage.setItem(LOCAL_VERSION_STORAGE_KEY, CURRENT_APP_VERSION);
      return CURRENT_APP_VERSION;
    }
    return stored;
  } catch {
    return CURRENT_APP_VERSION;
  }
}

export function saveLocalVersion(version: string): void {
  try {
    const cleaned = version.trim().replace(/^v/i, "");
    if (cleaned) {
      window.localStorage.setItem(LOCAL_VERSION_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage write errors in restricted webviews
  }
}

type SWUpdateFn = (reloadPage?: boolean) => Promise<void>;

let registeredUpdateSW: SWUpdateFn | null = null;

export function registerSWUpdateHandler(fn: SWUpdateFn): void {
  registeredUpdateSW = fn;
}

export async function invokeSWUpdate(reloadPage = true): Promise<boolean> {
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.update()));
    } catch {
      // Ignore SW update check failures
    }
  }

  if (registeredUpdateSW) {
    try {
      await registeredUpdateSW(reloadPage);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
