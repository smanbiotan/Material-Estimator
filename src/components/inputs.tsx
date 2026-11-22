"use client";

import { useEffect, useState } from "react";
import { bpToPercentString, centavosToPlain, percentToBp, toCentavos } from "@/lib/money";

const base =
  "w-full rounded-md border bg-white disabled:bg-slate-50 disabled:text-slate-700 px-2 py-1.5 text-right text-base tabular-nums sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-200";

/**
 * Percent input that reports basis points on every valid keystroke (so totals update live).
 * Blank → null (inherit), when `nullable`. Invalid text is kept on screen with a red border and not reported.
 */
export function PercentInput({
  value,
  onChange,
  nullable = false,
  placeholder,
  min = -99.99,
  max = 1000,
  ariaLabel,
  className = "",
  disabled = false,
}: {
  value: number | null;
  onChange: (bp: number | null) => void;
  disabled?: boolean;
  nullable?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  ariaLabel: string;
  className?: string;
}) {
  const fmt = (v: number | null) => (v === null ? "" : bpToPercentString(v));
  const [text, setText] = useState(fmt(value));
  const [invalid, setInvalid] = useState(false);

  // Follow external changes (e.g. reset), but do not clobber what the user is typing.
  useEffect(() => {
    const parsed = text.trim() === "" ? null : percentToBp(text);
    if (parsed !== value) {
      setText(fmt(value));
      setInvalid(false);
    }
  }, [value]);

  return (
    <span className={`relative block ${className}`}>
      <input
        aria-label={ariaLabel}
        disabled={disabled}
        aria-invalid={invalid}
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        className={`${base} pr-6 ${invalid ? "border-red-500" : "border-slate-300"}`}
        onChange={(e) => {
          const t = e.target.value;
          setText(t);
          if (t.trim() === "") {
            if (nullable) {
              setInvalid(false);
              onChange(null);
            } else setInvalid(true);
            return;
          }
          const bp = percentToBp(t);
          if (bp === null || bp < min * 100 || bp > max * 100) {
            setInvalid(true);
            return;
          }
          setInvalid(false);
          onChange(bp);
        }}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-slate-400">%</span>
    </span>
  );
}

/** Money input reporting integer centavos on every valid keystroke. Blank → null. */
export function MoneyInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = "",
  disabled = false,
}: {
  value: number | null;
  onChange: (centavos: number | null) => void;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel: string;
  className?: string;
}) {
  const fmt = (v: number | null) => (v === null ? "" : centavosToPlain(v));
  const [text, setText] = useState(fmt(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    const parsed = text.trim() === "" ? null : toCentavos(text);
    if (parsed !== value) {
      setText(fmt(value));
      setInvalid(false);
    }
  }, [value]);

  return (
    <input
      aria-label={ariaLabel}
      disabled={disabled}
      aria-invalid={invalid}
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      className={`${base} ${invalid ? "border-red-500" : "border-slate-300"} ${className}`}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === "") {
          setInvalid(false);
          onChange(null);
          return;
        }
        const c = toCentavos(t);
        if (c === null || c < 0) {
          setInvalid(true);
          return;
        }
        setInvalid(false);
        onChange(c);
      }}
    />
  );
}
