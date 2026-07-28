"use client";

import { useId, type ReactNode } from "react";

/**
 * Every control is labelled — not placeholder-labelled — because the authoring
 * interface has to meet the same bar as the output it produces (ATAG Part A).
 */

export function TextField({
  label,
  value,
  onChange,
  help,
  placeholder,
  multiline,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
}) {
  const id = useId();
  return (
    <div>
      <label className="studio-label" htmlFor={id}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          className="studio-field"
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          {...(help ? { "aria-describedby": `${id}-help` } : {})}
        />
      ) : (
        <input
          id={id}
          className="studio-field"
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          {...(help ? { "aria-describedby": `${id}-help` } : {})}
        />
      )}
      {help ? (
        <p className="studio-help" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  help,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  help?: string;
}) {
  const id = useId();
  return (
    <div>
      <label className="studio-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="studio-field"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        {...(help ? { "aria-describedby": `${id}-help` } : {})}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {help ? (
        <p className="studio-help" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
  help,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  help?: string;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          className="mt-1 h-4 w-4 accent-studio-brand"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          {...(help ? { "aria-describedby": `${id}-help` } : {})}
        />
        <label className="text-sm" htmlFor={id}>
          {label}
        </label>
      </div>
      {help ? (
        <p className="studio-help ml-6.5" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  help,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  help?: string;
}) {
  const id = useId();
  return (
    <div>
      <label className="studio-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        className="studio-field"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(Number(event.target.value))}
        {...(help ? { "aria-describedby": `${id}-help` } : {})}
      />
      {help ? (
        <p className="studio-help" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <label className="studio-label" htmlFor={id}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="color"
          className="h-9 w-12 cursor-pointer rounded border border-studio-line"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          type="text"
          className="studio-field font-mono"
          value={value}
          aria-label={`${label} hex value`}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-studio-line pt-4 first:border-0 first:pt-0">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-studio-muted">
        {title}
      </h3>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

export function InlineHint() {
  return (
    <p className="studio-help">
      You can use **bold**, _italic_ and [link text](https://example.com).
    </p>
  );
}
