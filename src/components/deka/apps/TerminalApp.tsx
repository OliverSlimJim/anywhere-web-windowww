import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronRight, TerminalSquare } from "lucide-react";

import type { AppId } from "../os-config";

const APP_IDS: AppId[] = ["browser", "notes", "files", "terminal", "calculator", "settings", "arcade", "music"];

type Line = { id: number; text: string; kind?: "muted" | "accent" | "error" };

export function TerminalApp({ userName, onOpenApp }: { userName: string; onOpenApp: (app: AppId) => void }) {
  const nextId = useRef(4);
  const [lines, setLines] = useState<Line[]>([
    { id: 1, text: "DEKA OS terminal · local shell 1.0", kind: "accent" },
    { id: 2, text: "No commands leave this device. Type 'help' to see what I can do.", kind: "muted" },
    { id: 3, text: "" },
  ]);
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight });
  }, [lines]);

  const print = (text: string, kind?: Line["kind"]) => {
    const id = nextId.current++;
    setLines((current) => [...current, kind ? { id, text, kind } : { id, text }]);
  };

  const run = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    print(`${userName.toLowerCase().replace(/\s+/g, "-")}@deka ~ % ${trimmed}`);
    setHistory((current) => [...current, trimmed]);
    setHistoryIndex(-1);
    const commandParts = trimmed.split(/\s+/);
    const name = commandParts.shift() ?? "";
    const argument = commandParts.join(" ");

    switch (name.toLowerCase()) {
      case "help":
        print("help · about · apps · open <app> · echo <text> · date · whoami · neofetch · fortune · matrix · clear");
        break;
      case "about":
        print("DEKA OS is a playful web desktop. Deka Browser is its window to the wider web.", "accent");
        break;
      case "apps":
        print(APP_IDS.join("  ·  "));
        break;
      case "open": {
        const app = argument.toLowerCase() as AppId;
        if (APP_IDS.includes(app)) {
          print(`Opening ${app}…`, "accent");
          onOpenApp(app);
        } else {
          print(`Unknown app: ${argument || "(none)"}. Try 'apps'.`, "error");
        }
        break;
      }
      case "echo":
        print(argument);
        break;
      case "date":
        print(new Date().toString());
        break;
      case "whoami":
        print(userName, "accent");
        break;
      case "neofetch":
        print(`        ◆        ${userName}@deka`, "accent");
        print("      ◆ ◆ ◆      OS: DEKA OS 1.0 (web)");
        print("        ◆        Shell: deka-sh");
        print("                 Apps: 6 installed");
        print("                 Storage: this browser only", "muted");
        break;
      case "fortune": {
        const fortunes = ["The bug is probably a feature wearing a disguise.", "Your next click has great potential.", "The desktop goblin believes in you.", "404: prophecy not found.", "Today is a good day to save your work."];
        print(fortunes[Math.floor(Math.random() * fortunes.length)], "accent");
        break;
      }
      case "matrix":
        print("01000100 01000101 01001011 01000001", "accent");
        print("  /\\_/\\   code rains softly   /\\_/\\", "accent");
        print("  ( o.o )   welcome to the void", "accent");
        print("   > ^ <", "accent");
        break;
      case "clear":
        setLines([]);
        break;
      default:
        print(`deka-sh: command not found: ${name}. Type 'help'.`, "error");
    }
    print("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    run(command);
    setCommand("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-chrome font-mono text-[13px]">
      <div ref={outputRef} className="min-h-0 flex-1 overflow-y-auto p-4 leading-6" aria-live="polite">
        {lines.map((line) => (
          <div key={line.id} className={`whitespace-pre-wrap break-words ${line.kind === "accent" ? "text-primary" : line.kind === "error" ? "text-destructive" : line.kind === "muted" ? "text-muted-foreground" : "text-foreground"}`}>{line.text || "\u00a0"}</div>
        ))}
      </div>
      <form onSubmit={submit} className="flex items-center gap-2 border-t bg-card px-4 py-3">
        <ChevronRight className="h-4 w-4 shrink-0 text-primary" />
        <label htmlFor="deka-terminal-input" className="sr-only">Terminal command</label>
        <input
          id="deka-terminal-input"
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp") {
              event.preventDefault();
              const next = historyIndex < 0 ? history.length - 1 : Math.max(0, historyIndex - 1);
              setHistoryIndex(next);
              setCommand(history[next] ?? "");
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              const next = historyIndex + 1;
              if (next >= history.length) {
                setHistoryIndex(-1);
                setCommand("");
              } else {
                setHistoryIndex(next);
                setCommand(history[next] ?? "");
              }
            }
          }}
          autoComplete="off"
          spellCheck={false}
          placeholder="Type a command…"
          className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
        />
        <TerminalSquare className="h-4 w-4 text-muted-foreground" />
      </form>
    </div>
  );
}
