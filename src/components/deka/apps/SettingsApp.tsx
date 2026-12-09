import { Check, Monitor, RotateCcw, Snowflake, Sparkles, UserRound, SlidersHorizontal, Zap } from "lucide-react";

import { DEFAULT_PREFERENCES, type AccentName, type DekaPreferences, type WallpaperName, type ThemeName } from "../os-config";

const accents: Array<{ id: AccentName; label: string; className: string }> = [
  { id: "cranberry", label: "Cranberry", className: "bg-primary" },
  { id: "evergreen", label: "Evergreen", className: "bg-chart-4" },
  { id: "gold", label: "Solstice gold", className: "bg-chart-3" },
];

const themes: Array<{ id: ThemeName; label: string; detail: string }> = [
  { id: "classic", label: "Classic", detail: "DEKA original" },
  { id: "vaporwave", label: "Vaporwave", detail: "Neon purple + pink" },
  { id: "terminal", label: "Terminal", detail: "Green phosphor" },
  { id: "horror", label: "Horror", detail: "Blood-red night" },
  { id: "pixel", label: "Pixel", detail: "Retro arcade" },
];

const wallpapers: Array<{ id: WallpaperName; label: string }> = [
  { id: "aurora", label: "Aurora" },
  { id: "grid", label: "Night grid" },
  { id: "solstice", label: "Solstice" },
];

export function SettingsApp({ preferences, userName, onChange }: { preferences: DekaPreferences; userName: string; onChange: (next: DekaPreferences) => void }) {
  return (
    <div className="h-full overflow-y-auto bg-background p-5 sm:p-7">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary"><Sparkles className="h-5 w-5" /></span>
          <div>
            <h2 className="font-display text-xl font-semibold text-foreground">Make DEKA yours</h2>
            <p className="text-xs text-muted-foreground">Signed-in accounts sync appearance across devices; temporary sessions save locally.</p>
          </div>
        </div>

        <section className="settings-section">
          <div className="settings-heading"><UserRound className="h-4 w-4" /> Profile</div>
          <label className="mt-3 block text-xs font-medium text-muted-foreground" htmlFor="deka-user-name">Display name</label>
          <input
            id="deka-user-name"
            value={userName || "User"}
            readOnly
            aria-describedby="deka-user-name-help"
            className="mt-2 w-full rounded-lg border bg-secondary px-3 py-2 text-sm text-foreground outline-none"
          />
          <p id="deka-user-name-help" className="mt-2 text-[11px] text-muted-foreground">Your display name is your DEKA username.</p>
        </section>

        <section className="settings-section">
          <div className="settings-heading"><Sparkles className="h-4 w-4" /> Accent color</div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {accents.map((accent) => (
              <button
                type="button"
                key={accent.id}
                onClick={() => onChange({ ...preferences, accent: accent.id })}
                className={`relative rounded-xl border p-3 text-left transition-colors ${preferences.accent === accent.id ? "border-primary bg-primary/10" : "bg-secondary/50 hover:bg-secondary"}`}
              >
                <span className={`mb-2 block h-7 w-7 rounded-full ${accent.className}`} />
                <span className="text-xs font-medium text-foreground">{accent.label}</span>
                {preferences.accent === accent.id && <Check className="absolute right-2 top-2 h-3.5 w-3.5 text-primary" />}
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-heading"><Sparkles className="h-4 w-4" /> Theme collection</div>
          <p className="mt-2 text-xs text-muted-foreground">Choose a complete look. Your choice is saved on this device.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{themes.map(theme => <button type="button" key={theme.id} onClick={() => onChange({ ...preferences, theme: theme.id })} className={"rounded-xl border p-3 text-left " + (preferences.theme === theme.id ? "border-primary bg-primary/10" : "bg-secondary/40 hover:bg-secondary")}><span className={"mb-2 block h-8 rounded-md theme-swatch theme-swatch-" + theme.id} /><span className="block text-xs font-semibold text-foreground">{theme.label}</span><span className="mt-1 block text-[10px] text-muted-foreground">{theme.detail}</span></button>)}</div>
        </section>

        <section className="settings-section">
          <div className="settings-heading"><Monitor className="h-4 w-4" /> Wallpaper</div>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {wallpapers.map((wallpaper) => (
              <button type="button" key={wallpaper.id} onClick={() => onChange({ ...preferences, wallpaper: wallpaper.id })} className={`overflow-hidden rounded-xl border text-left ${preferences.wallpaper === wallpaper.id ? "border-primary" : "border-border"}`}>
                <span className={`settings-wallpaper-preview wallpaper-${wallpaper.id}`} />
                <span className="block bg-card px-2 py-2 text-xs text-foreground">{wallpaper.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section space-y-1">
          <label className="settings-toggle">
            <span className="flex items-center gap-3"><Snowflake className="h-4 w-4 text-primary" /><span><span className="block text-sm text-foreground">Ambient snow</span><span className="block text-xs text-muted-foreground">A gentle layer over the desktop</span></span></span>
            <input type="checkbox" checked={preferences.snow} onChange={(event) => onChange({ ...preferences, snow: event.target.checked })} className="deka-switch" />
          </label>
          <label className="settings-toggle">
            <span className="flex items-center gap-3"><Monitor className="h-4 w-4 text-primary" /><span><span className="block text-sm text-foreground">Reduce motion</span><span className="block text-xs text-muted-foreground">Turn off window and desktop animations</span></span></span>
            <input type="checkbox" checked={preferences.reduceMotion} onChange={(event) => onChange({ ...preferences, reduceMotion: event.target.checked })} className="deka-switch" />
          </label>
        </section>

        <section className="settings-section">
          <div className="settings-heading"><SlidersHorizontal className="h-4 w-4" /> Window transparency</div>
          <div className="mt-3 flex items-center gap-4">
            <input aria-label="Window transparency" type="range" min="45" max="100" step="1" value={preferences.windowOpacity} onChange={event => onChange({ ...preferences, windowOpacity: Number(event.target.value) })} className="w-full accent-primary" />
            <span className="w-12 text-right font-mono text-xs text-primary">{preferences.windowOpacity}%</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Make app windows glassy or solid. The setting is saved with your appearance preferences.</p>
          <label className="settings-toggle mt-4">
            <span className="flex items-center gap-3"><Zap className="h-4 w-4 text-primary" /><span><span className="block text-sm text-foreground">Chaos mode</span><span className="block text-xs text-muted-foreground">Unlock extra silly surprises inside Arcade.</span></span></span>
            <input type="checkbox" checked={preferences.chaosMode} onChange={event => onChange({ ...preferences, chaosMode: event.target.checked })} className="deka-switch" />
          </label>
        </section>

        <button type="button" onClick={() => onChange(DEFAULT_PREFERENCES)} className="mt-5 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground">
          <RotateCcw className="h-3.5 w-3.5" /> Restore default appearance
        </button>
      </div>
    </div>
  );
}
