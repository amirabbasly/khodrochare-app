"use client";

import { useEffect, useRef } from "react";

export function AuthErrorAlert({ message, onClose }: { message: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  if (!message) return null;
  const isNetwork = /اینترنت|اتصال|سرور|زمان اتصال/.test(message);
  return <div className="auth-alert-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="auth-alert" role="alertdialog" aria-modal="true" aria-labelledby="auth-alert-title" aria-describedby="auth-alert-message" dir="rtl">
      <span className="auth-alert-icon" aria-hidden="true">!</span>
      <h2 id="auth-alert-title">{isNetwork ? "بررسی اتصال" : "ثبت درخواست انجام نشد"}</h2>
      <p id="auth-alert-message">{message}</p>
      <button ref={closeRef} className="primary-button auth-alert-close" type="button" onClick={onClose}>متوجه شدم</button>
    </section>
  </div>;
}
