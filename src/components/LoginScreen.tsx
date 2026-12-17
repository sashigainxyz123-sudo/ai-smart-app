import React, { useEffect, useState } from "react";
import { ArrowRight, Check, Loader2, Sparkles, User } from "lucide-react";
import type { LegalDocId } from "../data/legalDocuments";
import {
  checkGoogleRedirectResult,
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithGoogle,
} from "../firebase";
import type { UserProfile } from "../types/study";
import { BoardSelector } from "./BoardSelector";
import { DiamondLogo } from "./DiamondLogo";
import { FirebaseSetupModal } from "./FirebaseSetupModal";
import { LegalDocumentModal } from "./LegalDocumentModal";

interface LoginScreenProps {
  educationBoard: string;
  onChangeBoard: (board: string) => void;
  onLogin: (profile: UserProfile) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  educationBoard,
  onChangeBoard,
  onLogin,
}) => {
  const [guestName, setGuestName] = useState("");
  const [guestError, setGuestError] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(true);
  const [consentError, setConsentError] = useState("");
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocId | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  // Handle redirect-based Google sign-in completion (mobile WebView / APK)
  useEffect(() => {
    let active = true;
    checkGoogleRedirectResult().then((fbUser) => {
      if (!active || !fbUser) return;
      onLogin({
        id: fbUser.uid,
        name:
          fbUser.displayName ||
          fbUser.email?.split("@")[0] ||
          "Student",
        email: fbUser.email || undefined,
        photoURL: fbUser.photoURL || undefined,
        authType: "google",
        streakDays: 1,
        lastActiveDate: todayStr,
        quizzesTaken: 0,
        totalQuestionsAnswered: 0,
        totalCorrectAnswers: 0,
      });
    });
    return () => {
      active = false;
    };
  }, [onLogin, todayStr]);

  const ensureConsent = (): boolean => {
    if (!consentAccepted) {
      setConsentError(
        "Please accept the Terms & Conditions, Privacy Policy, and AI Academic Disclaimer to continue."
      );
      return false;
    }
    setConsentError("");
    return true;
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureConsent()) return;

    const cleaned = guestName.trim();
    if (cleaned.length < 2) {
      setGuestError("Please enter a username (at least 2 characters).");
      return;
    }
    onLogin({
      id: `guest-${Date.now()}`,
      name: cleaned,
      authType: "guest",
      streakDays: 1,
      lastActiveDate: todayStr,
      quizzesTaken: 0,
      totalQuestionsAnswered: 0,
      totalCorrectAnswers: 0,
    });
  };

  const handleGoogleSignIn = async () => {
    setGoogleError("");
    if (!ensureConsent()) return;

    if (!isFirebaseConfigured) {
      setShowSetupModal(true);
      return;
    }

    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.status === "signed_in" && result.user) {
        onLogin({
          id: result.user.uid,
          name:
            result.user.displayName ||
            result.user.email?.split("@")[0] ||
            "Student",
          email: result.user.email || undefined,
          photoURL: result.user.photoURL || undefined,
          authType: "google",
          streakDays: 1,
          lastActiveDate: todayStr,
          quizzesTaken: 0,
          totalQuestionsAnswered: 0,
          totalCorrectAnswers: 0,
        });
      }
    } catch (err) {
      setGoogleError(formatFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-4 py-6 sm:py-8 bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-[#F8FAFC] overflow-y-auto">
      <div className="w-full max-w-md">
        <div className="rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-lg shadow-slate-900/5 dark:shadow-black/30">
          {/* Prominent 3D Crystal Diamond + Brand Identity inside Login Card */}
          <div className="flex flex-col items-center text-center pb-5 mb-5 border-b border-slate-100 dark:border-slate-800/80">
            <DiamondLogo size={102} variant="hero" animate3D sparkles />
            <h1 className="mt-2.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              AI Smart Study
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-medium text-[#06B6D4] dark:text-[#38BDF8] tracking-wide">
              Your Personal AI Study Companion
            </p>
            <p className="mt-1.5 text-xs text-[#475569] dark:text-slate-400 max-w-xs">
              Step-by-step doubts, summaries, timetables, mind maps, and adaptive MCQ mock tests.
            </p>
          </div>

          {/* Onboarding Board / University / Exam Selector */}
          <div className="mb-5">
            <BoardSelector
              compact
              label="Select Education Board / University / Exam"
              value={educationBoard}
              onChange={onChangeBoard}
            />
          </div>

          {/* Option 1: Real Firebase Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-sm px-4 py-3 hover:opacity-95 active:scale-[0.99] disabled:opacity-70 transition cursor-pointer"
          >
            {googleLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          {googleError && (
            <p className="mt-2 text-xs text-rose-500 text-center">{googleError}</p>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              or continue as guest
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Option 2: Continue as Guest with customizable username */}
          <form onSubmit={handleGuestSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="guest-username"
                className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
              >
                Continue as Guest
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="guest-username"
                  type="text"
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    if (guestError) setGuestError("");
                  }}
                  placeholder="Enter your study name (e.g., Riya)"
                  maxLength={32}
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3B82F6] transition"
                />
              </div>
              {guestError && (
                <p className="mt-1.5 text-xs text-rose-500">{guestError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white font-semibold text-sm px-4 py-3 shadow-sm hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
            >
              <span>Enter Study Space</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Legal Consent Line + Pre-checked Required Checkbox */}
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-start gap-2.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={consentAccepted}
                aria-label="Agree to Terms & Conditions, Privacy Policy, and AI Academic Disclaimer"
                onClick={() => {
                  const next = !consentAccepted;
                  setConsentAccepted(next);
                  if (next) setConsentError("");
                }}
                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                  consentAccepted
                    ? "bg-[#3B82F6] border-[#3B82F6] text-white"
                    : "bg-slate-50 dark:bg-[#0B0F19] border-slate-300 dark:border-slate-600"
                }`}
              >
                {consentAccepted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </button>

              <p className="text-[11px] sm:text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                By continuing, you agree to AI Smart Study&apos;s{" "}
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("terms")}
                  className="font-semibold text-[#3B82F6] dark:text-[#38BDF8] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                ,{" "}
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("privacy")}
                  className="font-semibold text-[#3B82F6] dark:text-[#38BDF8] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                >
                  Privacy Policy
                </button>
                , and{" "}
                <button
                  type="button"
                  onClick={() => setActiveLegalDoc("disclaimer")}
                  className="font-semibold text-[#3B82F6] dark:text-[#38BDF8] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                >
                  AI Academic Disclaimer
                </button>
                .
              </p>
            </div>

            {consentError && (
              <p className="mt-2 text-xs text-rose-500 font-medium">
                {consentError}
              </p>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#06B6D4]" />
          <span>Your chats, notes, timetable, and quiz scores are saved on this device.</span>
        </p>
      </div>

      <FirebaseSetupModal
        open={showSetupModal}
        onClose={() => setShowSetupModal(false)}
      />

      <LegalDocumentModal
        open={activeLegalDoc !== null}
        docId={activeLegalDoc || "terms"}
        onSelectDoc={setActiveLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
      />
    </div>
  );
};
