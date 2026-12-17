import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Crop,
  Flashlight,
  Grid3X3,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { ChatAttachment } from "../types/study";

interface LiveCameraModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureSolve: (prompt: string, attachment: ChatAttachment) => void;
}

interface CropBounds {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const DEFAULT_CROP: CropBounds = { top: 6, right: 6, bottom: 6, left: 6 };

const QUICK_SOLVE_PROMPTS = [
  "Solve step-by-step",
  "Solve using NCERT method",
  "Explain formulas used",
  "Check my handwritten steps",
];

type MediaTrackWithTorch = MediaStreamTrack & {
  getCapabilities?: () => MediaTrackCapabilities & { torch?: boolean };
  applyConstraints?: (constraints: MediaTrackConstraints & { advanced?: Array<{ torch?: boolean }> }) => Promise<void>;
};

export const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  open,
  onClose,
  onCaptureSolve,
}) => {
  const [stage, setStage] = useState<"camera" | "crop">("camera");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [showGrid, setShowGrid] = useState(true);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [crop, setCrop] = useState<CropBounds>(DEFAULT_CROP);
  const [note, setNote] = useState("Solve step-by-step");

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImageRef = useRef<HTMLImageElement | null>(null);
  const fallbackFileRef = useRef<HTMLInputElement>(null);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopCameraTracks();
      setCameraError(null);
      setIsStartingCamera(true);

      if (!navigator.mediaDevices?.getUserMedia) {
        setIsStartingCamera(false);
        setCameraError(
          "Live camera streaming is not supported in this browser. You can upload a photo directly below."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        streamRef.current = stream;
        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => undefined);
        }

        const videoTrack = stream.getVideoTracks()[0] as MediaTrackWithTorch | undefined;
        if (videoTrack?.getCapabilities) {
          const caps = videoTrack.getCapabilities();
          setTorchSupported(Boolean(caps && "torch" in caps && caps.torch));
        }
      } catch {
        setCameraError(
          "Camera permission was blocked or no camera was detected. Use Upload Photo below to snap or pick an image."
        );
      } finally {
        setIsStartingCamera(false);
      }
    },
    [stopCameraTracks]
  );

  useEffect(() => {
    if (!open) {
      stopCameraTracks();
      setStage("camera");
      setCapturedUrl(null);
      setCrop(DEFAULT_CROP);
      setNote("Solve step-by-step");
      setCameraError(null);
      return;
    }

    if (stage === "camera") {
      void startCamera(facingMode);
    } else {
      stopCameraTracks();
    }

    return () => {
      stopCameraTracks();
    };
  }, [open, stage, facingMode, startCamera, stopCameraTracks]);

  const handleToggleTorch = async () => {
    const videoTrack = streamRef.current?.getVideoTracks()[0] as
      | MediaTrackWithTorch
      | undefined;
    if (!videoTrack?.applyConstraints || !torchSupported) return;
    const nextTorch = !torchOn;
    try {
      await videoTrack.applyConstraints({
        advanced: [{ torch: nextTorch }],
      });
      setTorchOn(nextTorch);
    } catch {
      setTorchSupported(false);
    }
  };

  const loadIntoCropStage = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      sourceImageRef.current = img;
      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
      setCapturedUrl(dataUrl);
      setCrop(DEFAULT_CROP);
      setStage("crop");
    };
    img.src = dataUrl;
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const frameDataUrl = canvas.toDataURL("image/jpeg", 0.92);
    stopCameraTracks();
    loadIntoCropStage(frameDataUrl);
  };

  const handleFallbackFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      if (result) {
        stopCameraTracks();
        loadIntoCropStage(result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Render live cropped preview whenever crop bounds change
  useEffect(() => {
    if (stage !== "crop" || !capturedUrl || !sourceImageRef.current) return;
    const canvas = previewCanvasRef.current;
    const img = sourceImageRef.current;
    if (!canvas || !naturalSize.w || !naturalSize.h) return;

    const sx = Math.round((crop.left / 100) * naturalSize.w);
    const sy = Math.round((crop.top / 100) * naturalSize.h);
    const sw = Math.max(
      24,
      Math.round(((100 - crop.left - crop.right) / 100) * naturalSize.w)
    );
    const sh = Math.max(
      24,
      Math.round(((100 - crop.top - crop.bottom) / 100) * naturalSize.h)
    );

    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  }, [stage, capturedUrl, crop, naturalSize]);

  const handleSolveNow = () => {
    const img = sourceImageRef.current;
    if (!img || !naturalSize.w || !naturalSize.h) return;

    const sx = Math.round((crop.left / 100) * naturalSize.w);
    const sy = Math.round((crop.top / 100) * naturalSize.h);
    const sw = Math.max(
      24,
      Math.round(((100 - crop.left - crop.right) / 100) * naturalSize.w)
    );
    const sh = Math.max(
      24,
      Math.round(((100 - crop.top - crop.bottom) / 100) * naturalSize.h)
    );

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const outW = Math.round(sw * scale);
    const outH = Math.round(sh * scale);

    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    const ctx = exportCanvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const dataUrl = exportCanvas.toDataURL("image/jpeg", 0.9);
    const approxBytes = Math.round((dataUrl.length * 3) / 4);

    const attachment: ChatAttachment = {
      id: `scan-${Date.now()}`,
      name: `doubt-scan-${new Date().toISOString().slice(11, 19).replace(/:/g, "")}.jpg`,
      mimeType: "image/jpeg",
      data: dataUrl,
      size: approxBytes,
    };

    onCaptureSolve(
      note.trim() || "Solve this question step by step from the captured image.",
      attachment
    );
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0F19] text-white flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Live Doubt Camera Scanner"
    >
      {/* Top Bar */}
      <header className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-slate-800/80 bg-[#0B0F19]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] flex items-center justify-center">
            {stage === "camera" ? (
              <Camera className="w-4 h-4 text-white" />
            ) : (
              <Crop className="w-4 h-4 text-white" />
            )}
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold leading-tight">
              {stage === "camera" ? "Live Doubt Scanner" : "Crop & Add Study Note"}
            </h2>
            <p className="text-[11px] text-slate-400">
              {stage === "camera"
                ? "Frame textbook, notebook, or question paper clearly"
                : "Trim extra background and tap Solve Now"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {stage === "camera" && (
            <>
              {torchSupported && (
                <button
                  type="button"
                  onClick={handleToggleTorch}
                  className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                    torchOn
                      ? "bg-amber-400/20 text-amber-300 border border-amber-400/40"
                      : "bg-slate-800/90 text-slate-300 hover:text-white"
                  }`}
                  aria-label={torchOn ? "Turn flash off" : "Turn flash on"}
                  title="Flash / Torch"
                >
                  <Flashlight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition cursor-pointer ${
                  showGrid
                    ? "bg-[#06B6D4]/20 text-[#38BDF8] border border-[#06B6D4]/40"
                    : "bg-slate-800/90 text-slate-300 hover:text-white"
                }`}
                aria-label="Toggle framing grid"
                title="Framing grid"
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setFacingMode((m) => (m === "environment" ? "user" : "environment"))
                }
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800/90 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
                aria-label="Switch camera"
                title="Switch front / back camera"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800/90 text-slate-300 hover:text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <input
        ref={fallbackFileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFallbackFilePick}
        className="hidden"
      />

      {stage === "camera" ? (
        <>
          {/* Viewfinder */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center bg-black overflow-hidden">
            {cameraError ? (
              <div className="max-w-sm mx-auto px-6 py-8 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-800 flex items-center justify-center text-[#38BDF8]">
                  <Camera className="w-7 h-7" />
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={() => fallbackFileRef.current?.click()}
                  className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Upload / Pick Photo</span>
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`w-full h-full object-contain ${
                    facingMode === "user" ? "-scale-x-100" : ""
                  }`}
                />

                {isStartingCamera && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0B0F19]/80">
                    <div className="flex items-center gap-2.5 text-sm text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#06B6D4] animate-ping" />
                      <span>Starting live camera...</span>
                    </div>
                  </div>
                )}

                {/* Notebook / Textbook Framing Overlay */}
                {showGrid && !isStartingCamera && (
                  <div className="pointer-events-none absolute inset-6 sm:inset-12 border border-white/25 rounded-2xl">
                    {/* Corner brackets */}
                    <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-2 border-l-2 border-[#00F5D4] rounded-tl-xl" />
                    <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-2 border-r-2 border-[#00F5D4] rounded-tr-xl" />
                    <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-2 border-l-2 border-[#00F5D4] rounded-bl-xl" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-2 border-r-2 border-[#00F5D4] rounded-br-xl" />
                    {/* Rule-of-thirds guides */}
                    <div className="absolute inset-x-0 top-1/3 border-t border-white/15" />
                    <div className="absolute inset-x-0 top-2/3 border-t border-white/15" />
                    <div className="absolute inset-y-0 left-1/3 border-l border-white/15" />
                    <div className="absolute inset-y-0 left-2/3 border-l border-white/15" />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Shutter Footer */}
          <footer className="shrink-0 px-4 py-4 pb-safe bg-[#0B0F19] border-t border-slate-800/80 flex items-center justify-between gap-4 max-w-2xl mx-auto w-full">
            <button
              type="button"
              onClick={() => fallbackFileRef.current?.click()}
              className="min-h-[44px] px-3.5 rounded-2xl bg-slate-800/90 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#38BDF8]" />
              <span>Gallery</span>
            </button>

            <button
              type="button"
              onClick={handleCaptureFrame}
              disabled={Boolean(cameraError) || isStartingCamera}
              className="min-h-[54px] px-6 rounded-full bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white font-display font-bold text-sm shadow-lg disabled:opacity-40 hover:opacity-95 active:scale-95 transition flex items-center gap-2 cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              <span>Capture & Solve</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3.5 rounded-2xl bg-slate-800/90 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </footer>
        </>
      ) : (
        /* Crop & Quick Note Stage */
        <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 sm:p-6">
          <div className="max-w-2xl mx-auto space-y-4 pb-6">
            {/* Live Cropped Image Preview */}
            <div className="rounded-2xl bg-black border border-slate-800 p-2 flex items-center justify-center max-h-[42dvh] overflow-hidden">
              <canvas
                ref={previewCanvasRef}
                className="max-w-full max-h-[38dvh] object-contain rounded-xl"
              />
            </div>

            {/* Crop Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 mr-1">
                Quick Crop:
              </span>
              <button
                type="button"
                onClick={() => setCrop({ top: 0, right: 0, bottom: 0, left: 0 })}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
              >
                Full Frame
              </button>
              <button
                type="button"
                onClick={() => setCrop({ top: 15, right: 10, bottom: 15, left: 10 })}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
              >
                Center Box
              </button>
              <button
                type="button"
                onClick={() => setCrop({ top: 4, right: 4, bottom: 48, left: 4 })}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
              >
                Top Question
              </button>
              <button
                type="button"
                onClick={() => setCrop({ top: 48, right: 4, bottom: 4, left: 4 })}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
              >
                Bottom Question
              </button>
            </div>

            {/* Precision Edge Sliders */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#131A2A] border border-slate-800 p-3.5 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Trim Top</span>
                  <span className="tabular-nums text-[#38BDF8]">{crop.top}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={crop.top}
                  onChange={(e) =>
                    setCrop((c) => ({ ...c, top: Number(e.target.value) }))
                  }
                  className="w-full accent-[#06B6D4]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Trim Bottom</span>
                  <span className="tabular-nums text-[#38BDF8]">{crop.bottom}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={crop.bottom}
                  onChange={(e) =>
                    setCrop((c) => ({ ...c, bottom: Number(e.target.value) }))
                  }
                  className="w-full accent-[#06B6D4]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Trim Left</span>
                  <span className="tabular-nums text-[#38BDF8]">{crop.left}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={crop.left}
                  onChange={(e) =>
                    setCrop((c) => ({ ...c, left: Number(e.target.value) }))
                  }
                  className="w-full accent-[#06B6D4]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Trim Right</span>
                  <span className="tabular-nums text-[#38BDF8]">{crop.right}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={crop.right}
                  onChange={(e) =>
                    setCrop((c) => ({ ...c, right: Number(e.target.value) }))
                  }
                  className="w-full accent-[#06B6D4]"
                />
              </label>
            </div>

            {/* Quick Note Selector */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Quick Study Instruction
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SOLVE_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setNote(chip)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                      note === chip
                        ? "bg-[#3B82F6]/20 border-[#3B82F6] text-[#38BDF8]"
                        : "bg-[#131A2A] border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add custom instruction (e.g., Solve question 4(b) only)..."
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-[#131A2A] border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#06B6D4]"
              />
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCapturedUrl(null);
                  setStage("camera");
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retake</span>
              </button>

              <button
                type="button"
                onClick={handleSolveNow}
                className="flex-1 min-h-[46px] px-5 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white font-display font-bold text-sm hover:opacity-95 active:scale-99 transition flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <Sparkles className="w-4 h-4" />
                <span>Solve Now</span>
                <Check className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
