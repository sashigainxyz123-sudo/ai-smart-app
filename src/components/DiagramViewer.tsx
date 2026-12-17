import React, { useEffect, useMemo, useState } from "react";
import { Download, Image as ImageIcon, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { DiagramArtifact } from "../types/study";

interface DiagramViewerProps {
  diagram: DiagramArtifact;
}

export const DiagramViewer: React.FC<DiagramViewerProps> = ({ diagram }) => {
  const [zoom, setZoom] = useState(1);

  const svgBlobUrl = useMemo(() => {
    const blob = new Blob([diagram.svgMarkup], {
      type: "image/svg+xml;charset=utf-8",
    });
    return URL.createObjectURL(blob);
  }, [diagram.svgMarkup]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(svgBlobUrl);
    };
  }, [svgBlobUrl]);

  const safeSlug = (diagram.title || "study-diagram")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  const handleDownloadSVG = () => {
    const a = document.createElement("a");
    a.href = svgBlobUrl;
    a.download = `${safeSlug}.svg`;
    a.click();
  };

  const handleDownloadPNG = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 1000;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0F172A";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `${safeSlug}.png`;
        a.click();
      }
    };
    img.src = svgBlobUrl;
  };

  return (
    <div className="my-2 rounded-2xl bg-[#0B0F19] border border-slate-800 overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#131A2A]">
        <div className="min-w-0">
          <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
            {diagram.title}
          </div>
          {diagram.caption && (
            <div className="text-[11px] text-slate-400 truncate">
              {diagram.caption}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Zoom out diagram"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="min-h-[34px] px-2 rounded-lg bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Reset diagram zoom"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Zoom in diagram"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDownloadSVG}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0F19] border border-slate-700 text-[11px] font-semibold text-[#38BDF8] hover:border-[#38BDF8] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPNG}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#3B82F6] text-[11px] font-semibold text-white hover:bg-[#2563EB] flex items-center gap-1 cursor-pointer"
          >
            <ImageIcon className="w-3 h-3" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      <div className="overflow-auto custom-scroll max-h-[460px] p-3 flex justify-center">
        <img
          src={svgBlobUrl}
          alt={diagram.title}
          style={{ width: `${zoom * 100}%`, maxWidth: "none" }}
          className="rounded-xl border border-slate-800/80 block"
        />
      </div>
    </div>
  );
};
