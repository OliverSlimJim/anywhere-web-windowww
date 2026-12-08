import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";

export function CalendarApp() {
  const [month, setMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const days = useMemo(() => {
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const count = new Date(year, monthIndex + 1, 0).getDate();
    return [...Array(firstDay).fill(null), ...Array.from({ length: count }, (_, index) => index + 1)];
  }, [year, monthIndex]);
  const today = new Date();
  const moveMonth = (delta: number) => setMonth(current => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  return <div className="h-full overflow-y-auto bg-background p-5 text-foreground"><div className="mx-auto max-w-xl"><div className="mb-5 flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/15 text-primary"><CalendarDays className="h-6 w-6" /></span><div><h2 className="font-display text-xl font-semibold">Calendar</h2><p className="text-xs text-muted-foreground">A local calendar. No account sync or reminders sent anywhere.</p></div></div><section className="rounded-2xl border bg-card p-4"><div className="mb-4 flex items-center justify-between"><button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)} className="rounded-lg border p-2 hover:bg-secondary"><ChevronLeft className="h-4 w-4" /></button><h3 className="font-semibold">{month.toLocaleDateString([], { month: "long", year: "numeric" })}</h3><button type="button" aria-label="Next month" onClick={() => moveMonth(1)} className="rounded-lg border p-2 hover:bg-secondary"><ChevronRight className="h-4 w-4" /></button></div><div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-muted-foreground">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => <span key={day} className="py-2">{day}</span>)}</div><div className="grid grid-cols-7 gap-1">{days.map((day,index) => day === null ? <span key={"blank-"+index} /> : <button key={day} type="button" onClick={() => setSelectedDay(new Date(year, monthIndex, day))} className={"aspect-square rounded-lg text-sm transition-colors " + (selectedDay.getFullYear() === year && selectedDay.getMonth() === monthIndex && selectedDay.getDate() === day ? "bg-primary font-bold text-primary-foreground" : today.getFullYear() === year && today.getMonth() === monthIndex && today.getDate() === day ? "border border-primary text-primary" : "hover:bg-secondary")}>{day}</button>)}</div></section><div className="mt-4 rounded-xl border bg-card p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Selected date</p><p className="mt-1 font-semibold">{selectedDay.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p><p className="mt-2 text-xs text-muted-foreground">Event editing can be added next; this calendar currently keeps your selection in this open window.</p></div></div></div>;
}
