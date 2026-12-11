import { useCallback, useEffect, useState } from "react";
import { Film, Loader2, Play, Search } from "lucide-react";

type Hit = {
  identifier: string;
  title?: string;
  description?: string;
  year?: string | number;
};

type ArchiveResponse = {
  response?: { docs?: Hit[]; numFound?: number };
};

const FEATURED: Hit[] = [
  { identifier: "night_of_the_living_dead", title: "Night of the Living Dead (1968)", year: 1968 },
  { identifier: "plan_9_from_outer_space", title: "Plan 9 from Outer Space", year: 1959 },
  { identifier: "his_girl_friday", title: "His Girl Friday", year: 1940 },
  { identifier: "charade_1963", title: "Charade", year: 1963 },
  { identifier: "the_general_1926", title: "The General", year: 1926 },
];

function archiveEmbed(id: string) {
  return `https://archive.org/embed/${encodeURIComponent(id)}`;
}

function archivePage(id: string) {
  return `https://archive.org/details/${encodeURIComponent(id)}`;
}

export function MoviesApp() {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>(FEATURED);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<Hit | null>(FEATURED[0] ?? null);

  const search = useCallback(async (query: string) => {
    const term = query.trim();
    if (!term) {
      setHits(FEATURED);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q: `(${term}) AND mediatype:movies`,
        "fl[]": "identifier,title,year,description",
        rows: "24",
        page: "1",
        output: "json",
      });
      const url = `https://archive.org/advancedsearch.php?${params.toString()}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Archive search failed (${res.status})`);
      const data = (await res.json()) as ArchiveResponse;
      const docs = data.response?.docs ?? [];
      if (!docs.length) {
        setHits([]);
        setError("No titles matched. Try another search.");
      } else {
        setHits(docs);
        setActive(docs[0] ?? null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // keep featured on mount
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
      <div className="border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <Film className="h-5 w-5 text-primary" />
          <div>
            <h2 className="font-display text-sm font-semibold tracking-wide">Movies</h2>
            <p className="text-[11px] text-muted-foreground">Public-domain and archive streams inside Deka</p>
          </div>
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search(q);
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border/70 bg-secondary/30 px-3 py-1.5">
            <Search className="h-4 w-4 shrink-0 opacity-60" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search Archive.org films…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </div>
          <button type="submit" className="chrome-btn rounded-lg px-3 text-sm" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </button>
        </form>
        {error && <p className="mt-2 text-xs text-amber-200/90">{error}</p>}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(0,1fr)_240px]">
        <div className="flex min-h-0 flex-col border-r border-border/40">
          <div className="relative aspect-video w-full bg-black">
            {active ? (
              <iframe
                key={active.identifier}
                title={active.title || active.identifier}
                src={archiveEmbed(active.identifier)}
                className="h-full w-full border-0"
                allow="fullscreen; autoplay; encrypted-media"
                allowFullScreen
              />
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted-foreground">Select a title</div>
            )}
          </div>
          <div className="border-t border-border/50 px-4 py-3">
            <p className="font-medium leading-snug">{active?.title || "No selection"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Streams from Internet Archive (public library). Hosts that hard-block proxies are not used here.
            </p>
            {active && (
              <a
                className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                href={archivePage(active.identifier)}
                target="_blank"
                rel="noreferrer"
              >
                Open on Archive.org
              </a>
            )}
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto p-2">
          <p className="px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Library</p>
          <ul className="space-y-1">
            {hits.map((h) => {
              const selected = active?.identifier === h.identifier;
              return (
                <li key={h.identifier}>
                  <button
                    type="button"
                    onClick={() => setActive(h)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left text-sm transition ${
                      selected ? "bg-primary/20 text-foreground" : "hover:bg-secondary/50 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Play className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${selected ? "text-primary" : ""}`} />
                    <span className="min-w-0">
                      <span className="line-clamp-2 font-medium leading-snug">{h.title || h.identifier}</span>
                      {h.year != null && h.year !== "" && (
                        <span className="mt-0.5 block text-[11px] opacity-60">{String(h.year)}</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
