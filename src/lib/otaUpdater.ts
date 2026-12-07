import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

const MANIFEST_URL =
  'https://raw.githubusercontent.com/Censur-e/papillon-usmb-glass/main/ota-manifest.json';
const OTA_VERSION_KEY = 'usmb-ota-installed-version';

export interface OtaManifest {
  version: string;
  url: string;
  checksum?: string;
  notes?: string;
}

export async function notifyOtaReady(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // ignore if not applicable
  }
}

export const BUILTIN_APP_VERSION: string = import.meta.env.VITE_APP_VERSION || '1.0.0';

export function getInstalledOtaVersion(): string {
  try {
    return localStorage.getItem(OTA_VERSION_KEY) ?? BUILTIN_APP_VERSION;
  } catch {
    return BUILTIN_APP_VERSION;
  }
}

export async function checkOtaUpdate(): Promise<OtaManifest | null> {
  try {
    let manifest: OtaManifest;
    if (Capacitor.isNativePlatform()) {
      const res = await CapacitorHttp.get({
        url: `${MANIFEST_URL}?t=${Date.now()}`,
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
        responseType: 'json',
      });
      if (res.status < 200 || res.status >= 300) return null;
      manifest = typeof res.data === 'string' ? (JSON.parse(res.data) as OtaManifest) : (res.data as OtaManifest);
    } else {
      return null;
    }

    if (!manifest?.version || !manifest?.url) return null;
    const current = getInstalledOtaVersion();
    if (manifest.version === current) return null;
    return manifest;
  } catch {
    return null;
  }
}

export async function applyOtaUpdate(manifest: OtaManifest): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const bundle = await CapacitorUpdater.download({
    url: manifest.url,
    version: manifest.version,
    ...(manifest.checksum ? { checksum: manifest.checksum } : {}),
  });
  try {
    localStorage.setItem(OTA_VERSION_KEY, manifest.version);
  } catch {
    // ignore
  }
  await CapacitorUpdater.set(bundle);
}
