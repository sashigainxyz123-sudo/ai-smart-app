import React, { useEffect, useState } from "react";
import { DiamondLogo } from "./DiamondLogo";

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setExiting(true), 2250);
    const doneTimer = window.setTimeout(() => onComplete(), 2600);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      onClick={() => {
        setExiting(true);
        window.setTimeout(onComplete, 200);
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0F19] text-[#F8FAFC] cursor-pointer transition-opacity duration-300 ${
        exiting ? "opacity-0" : "opacity-100"
      }`}
      role="status"
      aria-label="Loading AI Smart Study"
    >
      <div className="relative flex flex-col items-center">
        <DiamondLogo size={172} variant="hero" animate3D sparkles />
        <div className="mt-5 text-center animate-fade-up">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            AI Smart Study
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-400 tracking-wide">
            Focused reasoning · Multimodal notes · Adaptive quizzes
          </p>
        </div>
      </div>

      <div className="absolute bottom-10 flex items-center gap-2 text-xs text-slate-500">
        <span className="h-1 w-16 overflow-hidden rounded-full bg-slate-800">
          <span className="block h-full w-full origin-left bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] animate-[fade-up-enter_1.5s_ease-out]" />
        </span>
      </div>
    </div>
  );
};
