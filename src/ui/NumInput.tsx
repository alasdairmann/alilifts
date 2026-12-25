import { useEffect, useRef, useState } from 'react';

/** Numeric field that keeps the typed text while focused ("103." stays as typed). */
export function NumInput({
  value,
  onChange,
  suggested,
  placeholder,
  decimal = true,
  scale = 1,
  className = 'num',
  label,
  signed = false,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  /** Shown greyed out while the field is empty, in stored units. */
  suggested?: number | null;
  placeholder?: string;
  decimal?: boolean;
  /** Display = stored * scale (e.g. kg -> lb). */
  scale?: number;
  className?: string;
  label?: string;
  /** Bodyweight: added weight is positive, assistance negative. Phone number pads have no minus key, so a sign button flips it. */
  signed?: boolean;
}) {
  const shown = (v: number | null | undefined) => (v == null ? '' : String(Math.round((signed ? Math.abs(v) : v) * scale * 100) / 100));
  const [text, setText] = useState(shown(value));
  const [neg, setNeg] = useState((value ?? suggested ?? 0) < 0);
  useEffect(() => {
    const v = value ?? suggested;
    if (v) setNeg(v < 0);
  }, [value, suggested]);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(shown(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, scale]);
  const input = (
    <input
      className={className}
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="next"
      placeholder={suggested != null ? shown(suggested) : placeholder}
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
        let n = parseFloat(t);
        if (signed && neg && n > 0 && !t.startsWith('-')) n = -n;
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
  if (!signed) return input;
  return (
    <span className="signed">
      <button
        type="button"
        className={`sign${neg ? ' neg' : ''}`}
        aria-label={neg ? 'Assisted (negative weight), tap for added weight' : 'Added weight, tap for assisted (negative)'}
        onClick={() => {
          setNeg(!neg);
          const v = value ?? suggested;
          if (v) onChange(neg ? Math.abs(v) : -Math.abs(v));
        }}
      >
        {neg ? '−' : '+'}
      </button>
      {input}
    </span>
  );
}
