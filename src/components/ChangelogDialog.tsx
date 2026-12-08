import { useEffect, useState } from "react";
import { AppWindow, FileText, FolderOpen, Globe2, Sparkles, TerminalSquare } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CHANGELOG_VERSION = "2026-12-08-deka-os";
const STORAGE_KEY = "slipstream-seen-changelog";

const updates = [
  {
    icon: AppWindow,
    title: "Welcome to DEKA OS",
    description: "Your browser now lives on a full desktop with draggable, resizable app windows, a launcher, and a dock.",
  },
  {
    icon: Globe2,
    title: "Deka Browser is still here",
    description: "All your tabs, bookmarks, media panels, downloads, and compatible extensions remain inside the Browser app.",
  },
  {
    icon: FileText,
    title: "Room for your own stuff",
    description: "Notes saves your writing on this device, Calculator handles quick math, and Files keeps local documents and images private.",
  },
  {
    icon: TerminalSquare,
    title: "Make it yours",
    description: "Try the DEKA terminal, then open Settings to change your name, accent color, wallpaper, snow, and motion.",
  },
];

export function ChangelogDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== CHANGELOG_VERSION) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      try {
        window.localStorage.setItem(STORAGE_KEY, CHANGELOG_VERSION);
      } catch {
        // Dismissing still works when browser storage is unavailable.
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="z-[400] max-h-[85vh] overflow-y-auto border-primary/40 bg-card text-card-foreground shadow-[0_0_50px_oklch(0.72_0.2_25/0.18)] sm:max-w-lg">
        <DialogHeader className="pr-7 text-left">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">DEKA OS · Version 1.0</p>
          <DialogTitle className="font-display text-2xl">Your new little desktop</DialogTitle>
          <DialogDescription>The same web superpowers, with much more to play with.</DialogDescription>
        </DialogHeader>

        <div className="my-2 space-y-3">
          {updates.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex gap-3 rounded-xl border border-primary/20 bg-secondary/50 p-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter>
          <button type="button" onClick={() => handleOpenChange(false)} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <FolderOpen className="h-4 w-4" /> Enter DEKA OS
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
