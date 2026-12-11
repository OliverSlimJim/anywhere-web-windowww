import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppWindow,
  Bell,
  Calculator,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Code2,
  Images,
  Palette,
  Activity,
  Clock3,
  FileText,
  FolderOpen,
  Globe2,
  Grid2X2,
  LockKeyhole,
  Power,
  Gamepad2,
  Bug,
  Music,
  Trophy,
  X,
  Search,
  Settings,
  Star,
  Snowflake,
  Sparkles,
  TerminalSquare,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

import { Browser } from "@/components/browser/Browser";
import { CalculatorApp } from "./apps/CalculatorApp";
import { CalendarApp } from "./apps/CalendarApp";
import { GalleryApp } from "./apps/GalleryApp";
import { HtmlStudioApp } from "./apps/HtmlStudioApp";
import { GameLibraryApp } from "./apps/GameLibraryApp";
import { GoblinClickerApp } from "./apps/GoblinClickerApp";
import { ThemeWorkshopApp } from "./apps/ThemeWorkshopApp";
import { SystemMonitorApp } from "./apps/SystemMonitorApp";
import { FilesApp } from "./apps/FilesApp";
import { NotesApp } from "./apps/NotesApp";
import { SettingsApp } from "./apps/SettingsApp";
import { TerminalApp } from "./apps/TerminalApp";
import { ArcadeApp } from "./apps/ArcadeApp";
import { MusicApp } from "./apps/MusicApp";
import { OsWindow, type DesktopWindow } from "./OsWindow";
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  normalizePreferences,
  type AppId,
  type DekaPreferences,
} from "./os-config";
import { isDekaAccountsConfigured, loginDekaAccount, logoutDekaAccount, registerDekaAccount, restoreDekaAccount, saveDekaCloudData } from "@/lib/deka-account";

// TEMP RESTORE STUB - full shell will be restored next
export function DekaOS() {
  return (
    <div className="deka-os grid h-full place-items-center bg-background text-foreground">
      <div className="max-w-md rounded-2xl border bg-card p-8 text-center">
        <p className="font-display text-2xl font-semibold">DEKA OS</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Shell restore in progress. Arcade and Core Clicker are already updated.
          Revert commit 555eb647 or wait for the full shell push.
        </p>
      </div>
    </div>
  );
}
