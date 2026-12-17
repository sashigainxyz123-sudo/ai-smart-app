import React, { useState } from "react";
import { Check, Copy, ExternalLink, KeyRound, X } from "lucide-react";

interface FirebaseSetupModalProps {
  open: boolean;
  onClose: () => void;
}

const ENV_SNIPPET = `VITE_FIREBASE_API_KEY="your-firebase-web-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_APP_ID="1:123456789:web:abcdef123456"`;

export const FirebaseSetupModal: React.FC<FirebaseSetupModalProps> = ({
  open,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(ENV_SNIPPET);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Configure Google Sign-In"
    >
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto custom-scroll rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6 animate-sheet-up">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-500/12 text-[#3B82F6] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">
                Configure Google Sign-In
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400">
                Admin setup required for live Google Authentication
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close setup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-[#475569] dark:text-slate-300">
          <p className="leading-relaxed">
            Google Sign-In uses real Firebase Authentication. Add your Firebase Web App keys to your <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0B0F19] font-mono text-xs">.env</code> file or environment Secrets, then reload:
          </p>

          <div className="rounded-2xl bg-[#0B0F19] border border-slate-800 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">
                .env
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Keys</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 text-[11px] font-mono text-[#38BDF8] overflow-x-auto leading-relaxed">
              {ENV_SNIPPET}
            </pre>
          </div>

          <ol className="space-y-1.5 list-decimal pl-4 text-xs text-[#475569] dark:text-slate-400">
            <li>Open Firebase Console and create/select your project, then add a Web App to get these 4 config values.</li>
            <li>Go to <strong>Authentication &rarr; Sign-in method</strong> and enable <strong>Google</strong>.</li>
            <li>Add this app&apos;s hostname under <strong>Authentication &rarr; Settings &rarr; Authorized domains</strong>.</li>
          </ol>

          <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/25 p-3 text-xs text-cyan-800 dark:text-[#67E8F9]">
            You can continue using <strong>Continue as Guest</strong> with a custom username right away without configuring Google Sign-In.
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <a
            href="https://console.firebase.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <span>Open Firebase Console</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-xs font-semibold cursor-pointer"
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
};
