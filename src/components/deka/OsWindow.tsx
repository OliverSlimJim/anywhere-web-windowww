import { useRef, type PointerEvent, type ReactNode } from "react";
import { Maximize2, Minimize2, Minus, X, type LucideIcon } from "lucide-react";

import type { AppId } from "./os-config";

export type DesktopWindow = {
  id: AppId;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  open: boolean;
  minimized: boolean;
  maximized: boolean;
};

type Gesture = {
  kind: "drag" | "resize";
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export function OsWindow({
  state,
  title,
  icon: Icon,
  active,
  onFocus,
  onChange,
  onClose,
  children,
}: {
  state: DesktopWindow;
  title: string;
  icon: LucideIcon;
  active: boolean;
  onFocus: () => void;
  onChange: (patch: Partial<DesktopWindow>) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const frameRef = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);

  const begin = (kind: Gesture["kind"], event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || state.maximized) return;
    if (kind === "drag" && (event.target as HTMLElement).closest("button")) return;
    onFocus();
    gesture.current = {
      kind,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: state.x,
      y: state.y,
      width: state.width,
      height: state.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    frameRef.current?.classList.add("os-window-dragging");
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const desktop = frameRef.current?.parentElement;
    const desktopWidth = desktop?.clientWidth ?? window.innerWidth;
    const desktopHeight = desktop?.clientHeight ?? window.innerHeight - 96;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;

    if (current.kind === "drag") {
      onChange({
        x: Math.min(desktopWidth - 160, Math.max(-current.width + 160, current.x + dx)),
        y: Math.min(desktopHeight - 52, Math.max(0, current.y + dy)),
      });
      return;
    }

    const maxWidth = Math.max(300, desktopWidth - current.x - 4);
    const maxHeight = Math.max(260, desktopHeight - current.y - 4);
    onChange({
      width: Math.min(maxWidth, Math.max(340, current.width + dx)),
      height: Math.min(maxHeight, Math.max(280, current.height + dy)),
    });
  };

  const end = (event: PointerEvent<HTMLElement>) => {
    const current = gesture.current;
    if (current?.pointerId !== event.pointerId) return;
    frameRef.current?.classList.remove("os-window-dragging");
    if (current.kind === "drag") {
      const desktop = frameRef.current?.parentElement;
      const width = desktop?.clientWidth ?? window.innerWidth;
      const height = desktop?.clientHeight ?? window.innerHeight - 96;
      if (state.x <= 18) {
        onChange({ x: 8, y: 8, width: Math.max(320, width / 2 - 12), height: height - 16, maximized: false });
      } else if (state.x + state.width >= width - 18) {
        onChange({ x: width / 2 + 4, y: 8, width: Math.max(320, width / 2 - 12), height: height - 16, maximized: false });
      } else if (state.y <= 4) {
        onChange({ maximized: true });
      }
    }
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const style = state.maximized
    ? { left: 8, top: 8, width: "calc(100% - 16px)", height: "calc(100% - 16px)", zIndex: state.z }
    : { left: state.x, top: state.y, width: state.width, height: state.height, zIndex: state.z };

  return (
    <section
      ref={frameRef}
      aria-label={`${title} window`}
      className={`os-window ${active ? "os-window-active" : ""} ${state.maximized ? "os-window-maximized" : ""}`}
      style={style}
      onPointerDownCapture={onFocus}
    >
      <header
        className="os-titlebar"
        onPointerDown={(event) => begin("drag", event)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => onChange({ maximized: !state.maximized })}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-primary/15 text-primary">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-semibold text-foreground">{title}</span>
        </div>
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            className="os-window-button"
            aria-label={`Minimize ${title}`}
            onClick={() => onChange({ minimized: true })}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="os-window-button"
            aria-label={state.maximized ? `Restore ${title}` : `Maximize ${title}`}
            onClick={() => onChange({ maximized: !state.maximized })}
          >
            {state.maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            className="os-window-button os-window-close"
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      {!state.maximized && (
        <button
          type="button"
          className="os-resize-handle"
          aria-label={`Resize ${title}`}
          onPointerDown={(event) => {
            event.stopPropagation();
            begin("resize", event);
          }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
      )}
    </section>
  );
}
