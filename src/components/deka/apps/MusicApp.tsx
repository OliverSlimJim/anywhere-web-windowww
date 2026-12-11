import { useEffect, useRef, useState } from "react";
import { Music } from "lucide-react";

export function MusicApp() {
  const [tracks, setTracks] = useState<Array<{ name: string; url: string }>>([]);
  const [activeTrack, setActiveTrack] = useState(0);
  const urls = useRef<string[]>([]);
  useEffect(() => () => { urls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  const addTracks = (list: FileList | null) => {
    if (!list?.length) return;
    const added = Array.from(list)
      .filter(file => file.type.startsWith("audio/"))
      .map(file => {
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        return { name: file.name, url };
      });
    setTracks(current => [...current, ...added]);
  };
  return (
    <div className="flex h-full flex-col items-center gap-4 overflow-y-auto bg-background p-6 text-center text-foreground">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-primary">
        <Music className="h-8 w-8" />
      </div>
      <div>
        <h2 className="font-display text-lg font-semibold">DEKA Music</h2>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">Build a local playlist from audio files on your device.</p>
      </div>
      <label className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        Add tracks
        <input
          className="sr-only"
          type="file"
          multiple
          accept="audio/*"
          onChange={e => {
            addTracks(e.target.files);
            e.currentTarget.value = "";
          }}
        />
      </label>
      {tracks.length > 0 && (
        <div className="w-full max-w-md rounded-xl border bg-card p-3 text-left">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Playlist · {tracks.length} tracks
          </p>
          {tracks.map((track, index) => (
            <button
              type="button"
              key={track.url}
              onClick={() => setActiveTrack(index)}
              className={
                "mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs " +
                (activeTrack === index ? "bg-primary/15 text-primary" : "hover:bg-secondary text-foreground")
              }
            >
              <Music className="h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{track.name}</span>
              {activeTrack === index && <span>Selected</span>}
            </button>
          ))}
        </div>
      )}
      {tracks[activeTrack] && (
        <audio key={tracks[activeTrack].url} src={tracks[activeTrack].url} controls className="w-full max-w-md" />
      )}
      <p className="text-[10px] text-muted-foreground">Browser-supported audio formats only. Files are not uploaded.</p>
    </div>
  );
}
