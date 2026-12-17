import React, { useState } from "react";
import {
  Bookmark,
  CalendarDays,
  Check,
  Download,
  Edit3,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { DiamondLogo } from "./DiamondLogo";
import { usePWAInstall } from "../hooks/usePWAInstall";
import type { ChatSession } from "../types/study";

export type ActiveScreen = "chat" | "planner" | "library";

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  sessions: ChatSession[];
  activeSessionId: string;
  activeScreen: ActiveScreen;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onTogglePinChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onDeleteChat: (id: string) => void;
  onNavigate: (screen: ActiveScreen) => void;
  onOpenSettings: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  open,
  onClose,
  sessions,
  activeSessionId,
  activeScreen,
  onNewChat,
  onSelectChat,
  onTogglePinChat,
  onRenameChat,
  onDeleteChat,
  onNavigate,
  onOpenSettings,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [showIOSInstall, setShowIOSInstall] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Touch swipe-left to close drawer
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const filteredSessions = [...sessions]
    .filter((s) => s.messages.length > 0 || s.id === activeSessionId)
    .filter((s) =>
      searchQuery.trim()
        ? s.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
        : true
    )
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });

  const handleStartEdit = (s: ChatSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(s.id);
    setEditTitle(s.title);
  };

  const handleSaveEdit = (id: string) => {
    const trimmed = editTitle.trim();
    if (trimmed) onRenameChat(id, trimmed);
    setEditingId(null);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX !== null && e.changedTouches[0].clientX - touchStartX < -65) {
            onClose();
          }
          setTouchStartX(null);
        }}
        className="relative z-10 w-[84vw] max-w-[320px] h-full flex flex-col bg-white dark:bg-[#0B0F19] border-r border-slate-200 dark:border-slate-800 shadow-2xl pt-safe pb-safe"
        aria-label="Study Navigation Drawer"
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <DiamondLogo size={30} variant="icon" animate3D className="shrink-0" />
            <span className="font-display text-base font-bold tracking-tight">
              AI Smart Study
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* + New Study Session */}
        <div className="p-3.5 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#06B6D4] via-[#3B82F6] to-[#6366F1] text-white text-sm font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Study Session</span>
          </button>

          {/* Primary Feature Navigation */}
          <nav className="space-y-1 pt-1">
            <button
              type="button"
              onClick={() => {
                onNavigate("planner");
                onClose();
              }}
              className={`w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium transition cursor-pointer ${
                activeScreen === "planner"
                  ? "bg-blue-500/12 text-[#3B82F6] dark:text-[#38BDF8]"
                  : "text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131A2A]"
              }`}
            >
              <CalendarDays className="w-4 h-4 shrink-0" />
              <span className="truncate">Smart Study Timetable</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigate("library");
                onClose();
              }}
              className={`w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium transition cursor-pointer ${
                activeScreen === "library"
                  ? "bg-blue-500/12 text-[#3B82F6] dark:text-[#38BDF8]"
                  : "text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131A2A]"
              }`}
            >
              <Bookmark className="w-4 h-4 shrink-0" />
              <span className="truncate">Saved Notes & Test History</span>
            </button>
          </nav>
        </div>

        {/* Searchable Study Chat History */}
        <div className="px-3.5 pb-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#475569] dark:text-slate-400">
              Study Chat History
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              {filteredSessions.length}
            </span>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search past chats..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#131A2A] border border-transparent focus:border-[#3B82F6] text-xs focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll px-2.5 space-y-1">
          {filteredSessions.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              No matching study chats yet.
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isActive =
                activeScreen === "chat" && session.id === activeSessionId;
              return (
                <div
                  key={session.id}
                  onClick={() => {
                    if (editingId !== session.id) {
                      onSelectChat(session.id);
                      onClose();
                    }
                  }}
                  className={`group flex items-center gap-2 min-h-[44px] px-2.5 py-2 rounded-xl transition cursor-pointer ${
                    isActive
                      ? "bg-slate-100 dark:bg-[#131A2A] text-[#0F172A] dark:text-white border border-slate-200 dark:border-slate-700/70"
                      : "hover:bg-slate-100/70 dark:hover:bg-[#131A2A]/70 text-[#475569] dark:text-slate-300"
                  }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0 text-slate-400" />

                  {editingId === session.id ? (
                    <div
                      className="flex-1 flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveEdit(session.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="w-full px-2 py-1 text-xs rounded-lg bg-white dark:bg-[#0B0F19] border border-[#3B82F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(session.id)}
                        className="p-1.5 text-emerald-500 hover:bg-emerald-500/10 rounded-lg cursor-pointer"
                        aria-label="Save chat title"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="flex-1 text-xs font-medium truncate">
                        {session.title || "Untitled Study Chat"}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePinChat(session.id);
                          }}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            session.pinned
                              ? "text-[#06B6D4]"
                              : "text-slate-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-slate-600 dark:hover:text-slate-200"
                          }`}
                          aria-label={session.pinned ? "Unpin chat" : "Pin chat"}
                          title={session.pinned ? "Unpin" : "Pin"}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleStartEdit(session, e)}
                          className="p-1.5 rounded-lg text-slate-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                          aria-label="Rename chat"
                          title="Rename"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteChat(session.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-rose-500 cursor-pointer"
                          aria-label="Delete chat"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Personalization & PWA Install */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-[#06B6D4] bg-cyan-500/10 hover:bg-cyan-500/15 transition cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Install Android / Web App</span>
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSInstall(true)}
              className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-[#06B6D4] bg-cyan-500/10 hover:bg-cyan-500/15 transition cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Install on iPhone / iPad</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131A2A] transition cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings &amp; Legal Privacy</span>
          </button>
        </div>
      </aside>

      {showIOSInstall && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#131A2A] border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-lg font-semibold">
              Install AI Smart Study
            </h3>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-300">
              1. Tap the <strong>Share</strong> icon in Safari.<br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSInstall(false)}
              className="mt-4 w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
