import { useEffect, useRef, useState } from 'react';

/** Numeric field that keeps the typed text while focused ("103." stays as typed). */
export function NumInput({
  value,
  onChange,
  placeholder,
  decimal = true,
  scale = 1,
  className = 'num',
  label,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  placeholder?: string;
  decimal?: boolean;
  /** Display = stored * scale (e.g. kg -> lb). */
  scale?: number;
  className?: string;
  label?: string;
}) {
  const shown = (v: number | null | undefined) => (v == null ? '' : String(Math.round(v * scale * 100) / 100));
  const [text, setText] = useState(shown(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(shown(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, scale]);
  return (
    <input
      className={className}
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="next"
      placeholder={placeholder}
      value={text}
      onFocus={(e) => {
        focused.current = true;
        e.currentTarget.select();
      }}
      onBlur={() => {
        focused.current = false;
        setText(shown(value));
      }}
      onChange={(e) => {
        const t = e.target.value.replace(',', '.');
        if (!/^-?\d*\.?\d*$/.test(t)) return;
        setText(t);
        if (t === '' || t === '-' || t === '.') return onChange(null);
        const n = parseFloat(t);
        if (Number.isFinite(n)) onChange(decimal ? n / scale : Math.round(n));
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const all = [...document.querySelectorAll<HTMLInputElement>('input.num')];
        const i = all.indexOf(e.currentTarget);
        if (i >= 0 && all[i + 1]) all[i + 1].focus();
        else e.currentTarget.blur();
      }}
    />
  );
}
