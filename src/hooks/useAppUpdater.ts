import { useCallback, useEffect, useRef, useState } from "react";
import {
  compareSemver,
  getEffectiveLocalVersion,
  invokeSWUpdate,
  type RemoteVersionManifest,
  saveLocalVersion,
} from "../utils/appVersion";

export type UpdateCheckState =
  | "idle"
  | "checking"
  | "up-to-date"
  | "update-available"
  | "error";

export function useAppUpdater() {
  const [currentVersion, setCurrentVersion] = useState<string>(() =>
    getEffectiveLocalVersion()
  );
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionManifest | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [isSeamlessUpdating, setIsSeamlessUpdating] = useState(false);
  const [checkState, setCheckState] = useState<UpdateCheckState>("idle");

  const startupCheckedRef = useRef(false);
  const updatingRef = useRef(false);

  const performSeamlessWebSync = useCallback(
    async (remote: RemoteVersionManifest) => {
      if (updatingRef.current) return;
      updatingRef.current = true;
      setIsSeamlessUpdating(true);
      setModalOpen(false);
      saveLocalVersion(remote.version);
      setCurrentVersion(remote.version.trim().replace(/^v/i, ""));

      window.setTimeout(async () => {
        try {
          await invokeSWUpdate(true);
        } finally {
          window.setTimeout(() => {
            window.location.reload();
          }, 900);
        }
      }, 1100);
    },
    []
  );

  const checkForUpdates = useCallback(
    async (manual = false): Promise<UpdateCheckState> => {
      if (manual) {
        setCheckState("checking");
      }

      try {
        const res = await fetch(`/version.json?ts=${Date.now()}`, {
          method: "GET",
          cache: "no-store",
          headers: {
            "Cache-Control": "no-store",
          },
        });

        if (!res.ok) {
          if (manual) setCheckState("error");
          return "error";
        }

        const remote = (await res.json()) as RemoteVersionManifest;
        if (!remote || typeof remote.version !== "string" || !remote.version.trim()) {
          if (manual) setCheckState("error");
          return "error";
        }

        const localVer = getEffectiveLocalVersion();
        setCurrentVersion(localVer);

        if (compareSemver(remote.version, localVer) > 0) {
          setUpdateInfo(remote);
          setCheckState("update-available");

          const sizeMB = Number(remote.sizeMB ?? 0);
          const requiresModal =
            Boolean(remote.forcePrompt) || sizeMB >= 30;

          if (requiresModal) {
            setModalOpen(true);
          } else {
            void performSeamlessWebSync(remote);
          }
          return "update-available";
        }

        if (manual) {
          setCheckState("up-to-date");
        } else {
          setCheckState("idle");
        }
        return "up-to-date";
      } catch {
        if (manual) setCheckState("error");
        return "error";
      }
    },
    [performSeamlessWebSync]
  );

  useEffect(() => {
    if (startupCheckedRef.current) return;
    startupCheckedRef.current = true;
    const timer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [checkForUpdates]);

  const handleUpdateNow = useCallback(() => {
    if (!updateInfo) return;
    if (updateInfo.downloadUrl && updateInfo.downloadUrl.trim().length > 0) {
      // External/direct APK download handled via anchor link click
      setModalOpen(false);
      return;
    }
    void performSeamlessWebSync(updateInfo);
  }, [updateInfo, performSeamlessWebSync]);

  const handleAskLater = useCallback(() => {
    // Session-only dismissal: prompts again next time the app opens
    setModalOpen(false);
  }, []);

  return {
    currentVersion,
    updateInfo,
    modalOpen,
    isSeamlessUpdating,
    checkState,
    checkForUpdates,
    handleUpdateNow,
    handleAskLater,
  };
}
