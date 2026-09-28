"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";

import { COLLEGE } from "@/lib/config";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DISMISSED_KEY = "campus-venue-install-dismissed";

export function InstallPrompt() {
  const [isMobile, setIsMobile] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(
    null,
  );

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 767px)");
    const isAppleMobile =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isStandalone = () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator &&
        Boolean(
          (navigator as Navigator & { standalone?: boolean }).standalone,
        ));
    const isDismissed = () => {
      try {
        return localStorage.getItem(DISMISSED_KEY) === "1";
      } catch {
        return false;
      }
    };
    const refreshView = () => {
      const mobile = mobileQuery.matches;
      setIsMobile(mobile);
      setIsIOS(isAppleMobile);
      setIsVisible(mobile && !isStandalone() && !isDismissed());
    };
    const initialTimer = window.setTimeout(refreshView, 0);

    const handleResize = refreshView;
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setIsVisible(mobileQuery.matches && !isDismissed());
    };
    const handleInstalled = () => {
      setInstallEvent(null);
      setIsVisible(false);
    };

    mobileQuery.addEventListener("change", handleResize);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.clearTimeout(initialTimer);
      mobileQuery.removeEventListener("change", handleResize);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (!isMobile || !isVisible) return null;

  async function install() {
    if (!installEvent) {
      setShowGuide((open) => !open);
      return;
    }

    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    if (choice.outcome === "accepted") setIsVisible(false);
  }

  function dismiss() {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // The prompt can still be dismissed for this render if storage is unavailable.
    }
    setIsVisible(false);
  }

  return (
    <aside
      className="fixed inset-x-3 z-40 mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-4 shadow-lg bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]"
      aria-label="Install staff portal"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white">
          <Download className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">
            Install {COLLEGE.shortName} Venue Booking
          </p>
          <p className="mt-0.5 text-xs leading-5 text-slate-600">
            Add the staff portal to your home screen for quick access.
          </p>
          {showGuide ? (
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-slate-700">
              {isIOS ? (
                <Share2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : null}
              {isIOS
                ? "In Safari, tap Share, then choose Add to Home Screen."
                : "Open your browser menu and choose Install app or Add to Home screen."}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          title="Dismiss"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <button
        type="button"
        onClick={install}
        className="mt-3 flex h-10 w-full items-center justify-center rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
      >
        {installEvent
          ? "Install app"
          : showGuide
            ? "Hide install steps"
            : "Install"}
      </button>
    </aside>
  );
}
