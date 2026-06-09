import React, { useState } from 'react';

export function Spinner() {
  return <span className="spinner" aria-label="loading" />;
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="error">{message}</div>;
}

export function Button({
  children,
  loading,
  variant = 'primary',
  small,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  small?: boolean;
}) {
  const cls = ['btn'];
  if (variant === 'secondary') cls.push('secondary');
  if (variant === 'danger') cls.push('danger');
  if (small) cls.push('small');
  return (
    <button className={cls.join(' ')} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Spinner /> : children}
    </button>
  );
}

/** Copies text to clipboard with brief "Copied" feedback. */
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      small
      variant="secondary"
      disabled={!text}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </label>
  );
}

export function Chips({ items, kind }: { items: string[]; kind?: 'good' | 'bad' }) {
  if (!items?.length) return <span className="muted">—</span>;
  return (
    <div className="chips">
      {items.map((it, i) => (
        <span key={i} className={`chip${kind ? ' ' + kind : ''}`}>
          {it}
        </span>
      ))}
    </div>
  );
}

/** A labeled, read-only generated answer with a Copy button. */
export function AnswerBlock({ title, text }: { title: string; text: string }) {
  if (!text) return null;
  return (
    <div className="answer-block">
      <div className="answer-head">
        <h4>{title}</h4>
        <CopyButton text={text} />
      </div>
      <div className="answer-text">{text}</div>
    </div>
  );
}
