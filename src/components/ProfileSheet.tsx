import React, { useState } from "react";
import { Award, Check, Flame, Loader2, LogOut, ShieldCheck, Target, X } from "lucide-react";
import {
  formatFirebaseAuthError,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutFirebase,
} from "../firebase";
import type { UserProfile } from "../types/study";
import { FirebaseSetupModal } from "./FirebaseSetupModal";

interface ProfileSheetProps {
  open: boolean;
  user: UserProfile;
  onClose: () => void;
  onUpdateUser: (updated: UserProfile) => void;
  onLogout: () => void;
}

export const ProfileSheet: React.FC<ProfileSheetProps> = ({
  open,
  user,
  onClose,
  onUpdateUser,
  onLogout,
}) => {
  const [editingName, setEditingName] = useState(user.name);
  const [savedNotice, setSavedNotice] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeError, setUpgradeError] = useState("");
  const [showSetupModal, setShowSetupModal] = useState(false);

  if (!open) return null;

  const avgAccuracy =
    user.totalQuestionsAnswered > 0
      ? Math.round((user.totalCorrectAnswers / user.totalQuestionsAnswered) * 100)
      : 0;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (trimmed.length < 2) return;
    onUpdateUser({ ...user, name: trimmed });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleConnectGoogle = async () => {
    setUpgradeError("");
    if (!isFirebaseConfigured) {
      setShowSetupModal(true);
      return;
    }

    setUpgrading(true);
    try {
      const result = await signInWithGoogle();
      if (result.status === "signed_in" && result.user) {
        onUpdateUser({
          ...user,
          id: result.user.uid,
          authType: "google",
          name: result.user.displayName || user.name,
          email: result.user.email || undefined,
          photoURL: result.user.photoURL || undefined,
        });
      }
    } catch (err) {
      setUpgradeError(formatFirebaseAuthError(err));
    } finally {
      setUpgrading(false);
    }
  };

  const handleSignOut = async () => {
    if (user.authType === "google") {
      await signOutFirebase();
    }
    onLogout();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Student Profile"
      >
        <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scroll rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6 animate-sheet-up">
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold truncate">{user.name}</h2>
                <p className="text-xs text-[#475569] dark:text-slate-400 truncate">
                  {user.authType === "google"
                    ? user.email || "Google Account"
                    : "Guest Study Profile"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close profile"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-2.5 mb-6">
            <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3 text-center">
              <Flame className="w-4 h-4 text-amber-500 mx-auto mb-1" />
              <div className="font-display text-xl font-bold tabular-nums">
                {user.streakDays}d
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400">
                Study Streak
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3 text-center">
              <Award className="w-4 h-4 text-[#06B6D4] mx-auto mb-1" />
              <div className="font-display text-xl font-bold tabular-nums">
                {user.quizzesTaken}
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400">
                Quizzes Done
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 p-3 text-center">
              <Target className="w-4 h-4 text-[#3B82F6] mx-auto mb-1" />
              <div className="font-display text-xl font-bold tabular-nums">
                {avgAccuracy}%
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400">
                Avg Accuracy
              </div>
            </div>
          </div>

          {/* Edit Username */}
          <form onSubmit={handleSaveName} className="space-y-2 mb-5">
            <label
              htmlFor="profile-username"
              className="block text-xs font-medium text-[#475569] dark:text-slate-300"
            >
              Display Username
            </label>
            <div className="flex gap-2">
              <input
                id="profile-username"
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                maxLength={32}
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:border-[#3B82F6]"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition cursor-pointer flex items-center gap-1.5"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Saved</span>
                  </>
                ) : (
                  <span>Update</span>
                )}
              </button>
            </div>
          </form>

          {/* Upgrade from Guest to Real Google Login */}
          {user.authType === "guest" && (
            <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0F19] p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="text-sm font-semibold">Switch to Google Account</div>
                  <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                    Sign in with Google while keeping all your existing chats, notes, and quiz scores.
                  </p>

                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    disabled={upgrading}
                    className="mt-3 min-h-[42px] px-4 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-70 transition cursor-pointer"
                  >
                    {upgrading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Connecting...</span>
                      </>
                    ) : (
                      <span>Connect Google Account</span>
                    )}
                  </button>

                  {upgradeError && (
                    <p className="mt-2 text-xs text-rose-500">{upgradeError}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Logout */}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-semibold transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <FirebaseSetupModal
        open={showSetupModal}
        onClose={() => setShowSetupModal(false)}
      />
    </>
  );
};
