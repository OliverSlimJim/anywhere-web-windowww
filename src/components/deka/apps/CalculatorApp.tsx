import { useState } from "react";
import { Delete } from "lucide-react";

type Operator = "+" | "−" | "×" | "÷";

function calculate(left: number, right: number, operator: Operator): number {
  if (operator === "+") return left + right;
  if (operator === "−") return left - right;
  if (operator === "×") return left * right;
  return right === 0 ? Number.NaN : left / right;
}

function format(value: number): string {
  if (!Number.isFinite(value)) return "Can't divide by zero";
  return String(Number(value.toFixed(10)));
}

export function CalculatorApp() {
  const [display, setDisplay] = useState("0");
  const [stored, setStored] = useState<number | null>(null);
  const [operator, setOperator] = useState<Operator | null>(null);
  const [waiting, setWaiting] = useState(false);

  const digit = (value: string) => {
    if (display.startsWith("Can't")) {
      setDisplay(value);
      return;
    }
    if (waiting) {
      setDisplay(value);
      setWaiting(false);
      return;
    }
    if (display.replace("-", "").replace(".", "").length >= 12) return;
    setDisplay(display === "0" ? value : display + value);
  };

  const decimal = () => {
    if (waiting || display.startsWith("Can't")) {
      setDisplay("0.");
      setWaiting(false);
    } else if (!display.includes(".")) {
      setDisplay(display + ".");
    }
  };

  const chooseOperator = (next: Operator) => {
    const value = Number(display);
    if (stored !== null && operator && !waiting) {
      const result = calculate(stored, value, operator);
      setDisplay(format(result));
      setStored(Number.isFinite(result) ? result : null);
    } else {
      setStored(value);
    }
    setOperator(next);
    setWaiting(true);
  };

  const equals = () => {
    if (stored === null || !operator) return;
    const result = calculate(stored, Number(display), operator);
    setDisplay(format(result));
    setStored(null);
    setOperator(null);
    setWaiting(true);
  };

  const clear = () => {
    setDisplay("0");
    setStored(null);
    setOperator(null);
    setWaiting(false);
  };

  const buttons: Array<{ label: string; action: () => void; kind?: "operator" | "equals" | "muted"; wide?: boolean }> = [
    { label: "AC", action: clear, kind: "muted" },
    { label: "+/−", action: () => setDisplay(display.startsWith("-") ? display.slice(1) : display === "0" ? "0" : `-${display}`), kind: "muted" },
    { label: "%", action: () => setDisplay(format(Number(display) / 100)), kind: "muted" },
    { label: "÷", action: () => chooseOperator("÷"), kind: "operator" },
    ...["7", "8", "9"].map((label) => ({ label, action: () => digit(label) })),
    { label: "×", action: () => chooseOperator("×"), kind: "operator" },
    ...["4", "5", "6"].map((label) => ({ label, action: () => digit(label) })),
    { label: "−", action: () => chooseOperator("−"), kind: "operator" },
    ...["1", "2", "3"].map((label) => ({ label, action: () => digit(label) })),
    { label: "+", action: () => chooseOperator("+"), kind: "operator" },
    { label: "0", action: () => digit("0"), wide: true },
    { label: ".", action: decimal },
    { label: "=", action: equals, kind: "equals" },
  ];

  return (
    <div className="flex h-full flex-col bg-background p-4">
      <div className="mb-3 flex min-h-24 flex-col items-end justify-end rounded-xl border bg-card px-4 py-3">
        <span className="h-4 text-xs text-muted-foreground">{stored !== null && operator ? `${format(stored)} ${operator}` : ""}</span>
        <output aria-label="Calculator result" className="max-w-full truncate font-mono text-3xl font-medium text-foreground">{display}</output>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-4 gap-2">
        {buttons.map((button) => (
          <button
            type="button"
            key={button.label}
            onClick={button.action}
            className={`calculator-key ${button.wide ? "col-span-2" : ""} ${button.kind === "operator" ? "bg-secondary text-primary" : button.kind === "equals" ? "bg-primary text-primary-foreground" : button.kind === "muted" ? "bg-secondary/70 text-muted-foreground" : "bg-card text-foreground"}`}
          >
            {button.label}
          </button>
        ))}
      </div>
      <button type="button" className="mx-auto mt-3 flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground" onClick={() => setDisplay(display.length > 1 ? display.slice(0, -1) : "0")}>
        <Delete className="h-3.5 w-3.5" /> Backspace
      </button>
    </div>
  );
}
