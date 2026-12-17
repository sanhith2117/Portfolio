import { useEffect, useRef, useState } from 'react';
import { PORTFOLIO_CONFIG } from '../../config/portfolio';

function legacyCopy(text: string): boolean {
  const prevFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    prevFocus?.focus({ preventScroll: true });
  }
}

export function ContactSection({ onGrowAgain }: { onGrowAgain: () => void }) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const timerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopyEmail = async () => {
    const email = PORTFOLIO_CONFIG.identity.email;
    let ok = false;

    try {
      await navigator.clipboard.writeText(email);
      ok = true;
    } catch {
      ok = legacyCopy(email);
    }

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    setCopyStatus(ok ? 'copied' : 'failed');
    let msg = ok ? 'Email copied' : 'Copy failed';
    if (msg === lastAnnouncementRef.current) {
      msg += '\u00A0';
    }
    lastAnnouncementRef.current = msg;
    setStatusMessage('');
    requestAnimationFrame(() => setStatusMessage(msg));

    timerRef.current = window.setTimeout(() => {
      setCopyStatus('idle');
      setStatusMessage('');
    }, 2200);
  };

  const { email, github, linkedin } = PORTFOLIO_CONFIG.identity;

  return (
    <section
      id="contact"
      data-scene-id="rebirth"
      data-chapter-id="rebirth"
      className="chapter-section contact-rebirth-section"
      aria-labelledby="contact-heading"
    >
      <div className="genome-container">
        <div className="genome-grid">
          <div className="contact-copy-col">
            <div className="eyebrow-label">
              <span className="eyebrow-dot" aria-hidden="true" />
              <span>Chapter 06 — Rebirth</span>
            </div>

            <h2 id="contact-heading" className="contact-headline">
              Let&apos;s build something.
            </h2>

            <p className="editorial-lead">
              Have an idea worth growing? Let&apos;s connect.
            </p>

            <div className="contact-email-row">
              <a
                href={`mailto:${email}`}
                data-cursor="project"
                className="contact-email-link"
              >
                {email}
              </a>

              <span className="copy-control-wrap">
                <button
                  type="button"
                  data-cursor="button"
                  className="nav-pill-btn copy-email-btn"
                  data-copied={copyStatus === 'copied' ? '' : undefined}
                  data-failed={copyStatus === 'failed' ? '' : undefined}
                  aria-label={`Copy email address ${email}`}
                  onClick={handleCopyEmail}
                >
                  <span aria-hidden="true">
                    {copyStatus === 'copied' ? '✓' : '⧉'}
                  </span>
                  <span>
                    {copyStatus === 'copied' ? 'Copied' : copyStatus === 'failed' ? 'Failed' : 'Copy email'}
                  </span>
                </button>
                <span className="copy-status-bubble" role="status">
                  {statusMessage}
                </span>
              </span>
            </div>

            <div className="contact-links-row">
              <a
                href={github}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="project"
                className="nav-pill-btn"
              >
                GitHub
              </a>
              <a
                href={linkedin}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor="project"
                className="nav-pill-btn"
              >
                LinkedIn
              </a>
              <button
                type="button"
                data-cursor="project"
                className="hero-primary-btn"
                onClick={onGrowAgain}
              >
                Grow again
              </button>
            </div>
          </div>

          <div className="contact-stage-col" aria-hidden="true" />
        </div>
      </div>

      <footer className="genome-footer">
        <div className="genome-container genome-footer-inner">
          <span className="footer-brand">{PORTFOLIO_CONFIG.site.brandTitle}</span>
          <span className="footer-credit">{PORTFOLIO_CONFIG.site.footerCredit}</span>
        </div>
      </footer>
    </section>
  );
}
