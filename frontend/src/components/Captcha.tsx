'use client';

import { useEffect, useRef, useCallback } from 'react';

declare global {
  interface Window {
    grecaptcha?: { render: (el: HTMLElement, opts: any) => number; reset: (id?: number) => void };
    onRecaptchaLoad?: () => void;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || '';

export function Captcha({ onVerify }: { onVerify: (token: string | null) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<number | null>(null);

  const render = useCallback(() => {
    if (!ref.current || !window.grecaptcha?.render || widgetId.current !== null) return;
    widgetId.current = window.grecaptcha.render(ref.current, {
      sitekey: SITE_KEY,
      callback: (t: string) => onVerify(t),
      'expired-callback': () => onVerify(null),
    });
  }, [onVerify]);

  useEffect(() => {
    if (!SITE_KEY) return;
    if (window.grecaptcha?.render) { render(); return; }
    if (!document.querySelector('script[src*="recaptcha"]')) {
      const s = document.createElement('script');
      s.src = 'https://www.google.com/recaptcha/api.js?onload=onRecaptchaLoad&render=explicit';
      s.async = true;
      document.head.appendChild(s);
    }
    window.onRecaptchaLoad = render;
    return () => { window.onRecaptchaLoad = undefined; };
  }, [render]);

  if (!SITE_KEY) return null;
  return <div ref={ref} />;
}
