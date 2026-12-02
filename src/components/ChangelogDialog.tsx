import { useEffect, useState } from "react";
import { Gift, Snowflake, Sparkles, TreePine } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CHANGELOG_VERSION = "2026-12-02-christmas";
const STORAGE_KEY = "slipstream-seen-changelog";

const updates = [
  {
    icon: TreePine,
    title: "Christmas colors are here",
    description:
      "The classic Matrix green look has been refreshed with cranberry red, evergreen accents, and warm holiday gold.",
  },
  {
    icon: Snowflake,
    title: "Snowfall intro",
    description:
      "The startup screen now has drifting snowflakes and festive lights instead of falling Matrix characters.",
  },
  {
    icon: Gift,
    title: "Browser fixes included",
    description:
      "This update also includes the recent proxy navigation and service-worker routing improvements.",
  },
];port { useEffect, useState } from "react";
import { Gift, Snowflake, Sparkles, TreePine } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const CHANGELOG_VERSION = "2026-12-02-christmas";
const STORAGE_KEY = "slipstream-seen-changelog";

const updates = [
  {
    icon: ArrowRight,
    title: "Smarter proxy navigation",
    description:
      "Improved handling of links that pass through nested proxy launcher pages, so navigation can resolve to the intended destination.",
  },
  {
    icon: Wrench,
    title: "Service-worker routing",
    description:
      "Hardened service-worker registration routing for proxied websites that try to register their own worker scripts.",
  },
  {
    icon: CheckCircle2,
    title: "Stability checks",
    description:
      "Added regression tests around nested proxy URLs and the injected browser compatibility script.",
  },
];

export function ChangelogDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== CHANGELOG_VERSION) {
        setOpen(true);
      }
    } catch {
      // If storage is unavailable, still show the latest changes for this session.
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
      <DialogContent className="max-h-[85vh] overflow-y-auto border-primary/40 bg-card text-card-foreground shadow-[0_0_50px_oklch(0.72_0.2_25/0.18)] sm:max-w-lg">
        <DialogHeader className="pr-7 text-left">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
            🎄 Slipstream · Holiday update
          </p>
          <DialogTitle className="font-display text-2xl">What’s new?</DialogTitle>
          <DialogDescription>
            A little holiday refresh for your browser.
          </DialogDescription>
        </DialogHeader>

        <div className="my-2 space-y-4">
          {updates.map(({ icon: Icon, title, description }) => (
            <div key={title} className="flex gap-3 rounded-xl border border-primary/20 bg-secondary/50 p-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-foreground">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter>
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Got it
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
