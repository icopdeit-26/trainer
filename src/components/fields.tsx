"use client";

import type { InputHTMLAttributes, ReactNode } from "react";

export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={`${id}-error`} className="field-error">{message}</p> : null;
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "onChange" | "value"> {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  error?: string;
  value: string;
  onValue: (value: string) => void;
}

export function TextField({ id, label, hint, optional, error, value, onValue, ...input }: TextFieldProps) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{optional && <span className="optional"> (opsional)</span>}</label>
      <input id={id} className="input" value={value} onChange={(event) => onValue(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} aria-required={!optional} {...input} />
      <FieldError id={id} message={error} />
      {hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
    </div>
  );
}

interface GroupProps { id: string; legend: ReactNode; aside?: ReactNode; hint?: string; error?: string; large?: boolean; children: ReactNode }

/** Kelompok pilihan. Bila belum diisi, fokus diarahkan ke kelompoknya supaya pesannya terbaca pembaca layar. */
export function Group({ id, legend, aside, hint, error, large, children }: GroupProps) {
  return (
    <fieldset id={id} className="group" tabIndex={-1} data-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
      <legend className={large ? "legend-large" : undefined}><span>{legend}</span>{aside && <span className="legend-aside">{aside}</span>}</legend>
      {hint && <p className="hint">{hint}</p>}
      {children}
      <FieldError id={id} message={error} />
    </fieldset>
  );
}

export function RadioCards<T extends string>({ name, value, options, onValue }: { name: string; value: string; options: Array<{ value: T; label: string }>; onValue: (value: T) => void }) {
  return (
    <div className="cards">
      {options.map((option) => (
        <label key={option.value} className="card-choice">
          <input type="radio" name={name} checked={value === option.value} onChange={() => onValue(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

export function SplitChoice<T extends string>({ name, value, options, onValue }: { name: string; value: string; options: Array<{ value: T; label: string }>; onValue: (value: T) => void }) {
  return (
    <div className="split">
      {options.map((option) => (
        <label key={option.value} className="split-choice">
          <input type="radio" name={name} className="visually-hidden" checked={value === option.value} onChange={() => onValue(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

export function Chip({ pressed, disabled, soft, onPress, children }: { pressed: boolean; disabled?: boolean; soft?: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <button type="button" className={soft ? "chip chip-soft" : "chip"} aria-pressed={pressed} disabled={disabled} onClick={onPress}>{children}</button>
  );
}

export function CheckRow({ id, checked, onChecked, boxed, children }: { id?: string; checked: boolean; onChecked: (value: boolean) => void; boxed?: boolean; children: ReactNode }) {
  return (
    <label className={boxed ? "card-choice" : "check-row"}>
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChecked(event.target.checked)} />
      <span>{children}</span>
    </label>
  );
}
