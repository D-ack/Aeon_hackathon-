"use client";
import { useEffect, useState } from "react";
import { DownloadIcon, ShareIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

/** Registers the service worker once and captures the install prompt. */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      listeners.forEach((l) => l());
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  return null;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** "Install app" button: native prompt on Chrome/Edge/Android, instructions on iOS/macOS Safari. */
export function InstallButton({ className }: { className?: string }) {
  const [, force] = useState(0);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(/iphone|ipad|ipod|macintosh/i.test(navigator.userAgent) && !("onbeforeinstallprompt" in window));
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  if (installed) return null;

  return (
    <Button
      variant="secondary"
      className={className}
      onClick={async () => {
        if (deferred) {
          await deferred.prompt();
          const { outcome } = await deferred.userChoice;
          if (outcome === "accepted") toast.success("AEON installed");
          deferred = null;
        } else if (ios) {
          toast("Install on iPhone, iPad or Mac", {
            description: "Tap the Share button, then “Add to Home Screen” (Safari on Mac: File › Add to Dock).",
            icon: <ShareIcon className="size-4" />,
            duration: 8000,
          });
        } else {
          toast("Install AEON", {
            description: "Use your browser menu › “Install app” or “Add to Home screen”.",
            duration: 6000,
          });
        }
      }}
    >
      <DownloadIcon /> Install app
    </Button>
  );
}
