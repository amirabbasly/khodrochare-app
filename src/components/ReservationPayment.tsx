"use client";
import { useEffect, useRef, useState } from "react";
import { api, errorMessage, type AssistanceRequest } from "@/lib/api";
import { startGateway, useWallet } from "@/lib/use-wallet";
import "./location-permission.css";

export function ReservationPayment({ request, onPaid, onCancelled }: { request: AssistanceRequest; onPaid: () => void; onCancelled: () => void }) {
  const wallet = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [walletPaid, setWalletPaid] = useState(false);
  const key = useRef<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const action = useRef(false);
  const awaiting = request.status === "AWAITING_RESERVATION";
  const amount = request.reservationRequiredToman || 0;

  useEffect(() => {
    const dialog = ref.current;
    if (!awaiting) {
      dialog?.close();
      return;
    }
    const show = () => {
      if (dialog && !dialog.open && !document.querySelector("dialog[open],.launch-splash")) dialog.showModal();
    };
    show();
    const timer = setInterval(show, 300);
    return () => clearInterval(timer);
  }, [awaiting, request.id]);

  if (["CANCELLED", "EXPIRED"].includes(request.status)) return null;

  async function payGateway() {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setError("");
    key.current ??= crypto.randomUUID();
    try {
      await startGateway(`/requests/${request.id}/reservation/checkout`, { idempotencyKey: key.current });
    } catch (e) {
      setError(errorMessage(e));
      key.current = null;
      action.current = false;
      setBusy(false);
    }
  }

  async function payWallet() {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request.id}/reservation/wallet`, { method: "POST", body: { confirmed: true } });
      setWalletPaid(true);
      window.dispatchEvent(new Event("khodrochare:wallet-refresh"));
      onPaid();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      action.current = false;
      setBusy(false);
    }
  }

  async function cancel() {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request.id}/no-agreement`, { method: "POST", body: {} });
      window.dispatchEvent(new Event("khodrochare:wallet-refresh"));
      onCancelled();
      if (awaiting) window.location.assign("tel:02182801043");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      action.current = false;
      setBusy(false);
    }
  }

  const content = <>
    <h3>{awaiting ? "اعزام کمتر از ۱۰ دقیقه" : "ورودی رزرو پرداخت شده"}</h3>
    <p>مبلغ ورودی رزرو و اجرت: {amount.toLocaleString("fa-IR")} تومان</p>
    {awaiting && <p>این مبلغ به‌صورت بیعانه نزد شرکت به امانت می‌ماند و در صورت عدم توافق، پیش از شروع کار به کیف پول شما بازگردانده می‌شود. هزینه نهایی توافق‌شده جدا از ورودی است.</p>}
    {!awaiting && <p role="status" className="reservation-paid-summary">ورودی رزرو پرداخت شده است؛ مبلغ نهایی خدمت پس از توافق با امدادگر مشخص می‌شود.</p>}
    {awaiting && <>
      <p>تا تأیید پرداخت، درخواست برای اعزام امدادگر منتشر نمی‌شود.</p>
      {walletPaid ? <p role="status">پرداخت رزرو از کیف پول انجام شد؛ درخواست برای اعزام ثبت شده است.</p> : <>
        <button className="primary-button" disabled={busy} onClick={payGateway}>{busy ? "در حال اتصال…" : "پرداخت رزرو با درگاه"}</button>
        <p>موجودی کیف پول: {wallet.data ? `${wallet.data.balanceToman.toLocaleString("fa-IR")} تومان` : "در حال دریافت…"}</p>
        <button className="primary-button" disabled={busy || !wallet.data || wallet.data.balanceToman < amount} onClick={payWallet}>پرداخت رزرو از کیف پول</button>
        {wallet.data && wallet.data.balanceToman < amount && <p role="status">موجودی کیف پول برای پرداخت رزرو کافی نیست؛ ابتدا کیف پول را شارژ کنید.</p>}
      </>}
    </>}
    {!request.operationsStartedAt && ["AWAITING_RESERVATION", "PENDING", "ACCEPTED", "ARRIVED"].includes(request.status) && <button className={awaiting ? "reservation-cancel-support" : "primary-button reservation-refund-button"} disabled={busy} onClick={cancel}>{awaiting ? "لغو درخواست و تماس با پشتیبانی" : "عدم توافق و بازگشت رزرو به کیف پول"}</button>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </>;

  return awaiting
    ? <dialog ref={ref} className="location-permission reservation-decision" dir="rtl" aria-label="پرداخت رزرو" onCancel={event => event.preventDefault()}>{content}</dialog>
    : <section className="parts-quote-panel" aria-label="پرداخت رزرو">{content}</section>;
}
