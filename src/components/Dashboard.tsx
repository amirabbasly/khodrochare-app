"use client";
import {OnsiteOptions,type OnsiteConfig} from './OnsiteOptions';
import {useCustomerProfileGate} from "@/lib/customer-auth";
import {AssistantChat} from "./AssistantChat";
import {WalletPanel} from "./WalletPanel";
import {useWallet} from "@/lib/use-wallet";

import Image from "next/image";
import Link from "next/link";
import { usePendingFeature } from "./PendingFeature";
import { SupportTickets } from "./SupportTickets";
import { ServiceReminders } from "./ServiceReminders";
import dynamic from 'next/dynamic';
import {ModuleLoading} from './ModuleLoading';
import type {HallRoute} from './hall/CarHall';
const VehicleViolations=dynamic(()=>import('./VehicleViolationPurchase').then(module=>module.VehicleViolations),{loading:ModuleLoading});
const DrivingScoreInquiry=dynamic(()=>import('./DrivingScoreInquiry').then(module=>module.DrivingScoreInquiry),{loading:ModuleLoading});
const InquiryHistory=dynamic(()=>import('./InquiryHistory').then(module=>module.InquiryHistory),{loading:ModuleLoading});
const MarketStore=dynamic(()=>import('./MarketStore').then(module=>module.MarketStore),{loading:ModuleLoading});
const CarHall=dynamic(()=>import('./hall/CarHall').then(module=>module.CarHall),{loading:ModuleLoading});
import { CustomerProfile } from "./CustomerProfile";
import "./account-polish.css";
import { IranPlate } from "@/components/IranPlate";
import { MapAddressPicker } from "@/components/MapAddressPicker";
import { VehicleSearch } from "@/components/SearchFields";
import { PaymentDialog } from "@/components/PaymentDialog";
import {NotificationPermission} from './NotificationPermission';
import {NotificationInbox} from './NotificationInbox';
import {ReservationPayment} from './ReservationPayment';
import {UnfinishedRequestNotice,useUnfinishedRequest} from './UnfinishedRequestNotice';
import { api, logout as backendLogout, errorMessage, requestStatus, type AssistanceRequest, type Vehicle, type Place, type VehicleModel, type PricingBreakdown } from "@/lib/api";
import { useAuthenticatedUser, useLiveRequest } from "@/lib/use-backend";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LocationTelemetry } from "@/components/LocationTelemetry";
import { LocationPermissionModal } from "@/components/LocationPermissionModal";
import { useRouter } from "next/navigation";
import {InspectionChoice} from './InspectionChoice';
import {DiagnosticOffer} from "./DiagnosticOffer";
import {MainServiceIcon} from "./MainServiceIcon";
import {MainServiceShortcuts} from "./MainServiceShortcuts";
import {StoreShop} from "./StoreShop";
import { BrandLogo, Icon } from "@/components/Icons";
import { MiniCar } from "@/components/Artwork";
import { LocationPickerMap, UserPinMap } from "@/components/Maps";
import { MoreDots3D, ServiceIllustration, type ServiceId } from "@/components/ServiceIllustration";

type View =
  | "home"
  | "wallet"
  | "history"
  | "market"
  | "store"
  | "hall"
  | "hallchat"
  | "profile"
  | "mycars"
  | "addresses"
  | "invite"
  | "reminder"
  | "support"
  | "notifications"
  | "service"
  | "waiting"
  | "diagnostic"
  | "fines"
  | "license"
  | "inquiries";

type SubmittedRequest = { service: Service; car: string; problem: string; lat: number; lng: number; server: AssistanceRequest };
type Service = { id: ServiceId; name: string; note: string; category: string };

const serviceAvailable = (service: Service) => ["roadside","transport","expert","reminder","maintenance","carwash","inspection","diagnostic","fines","license"].includes(service.id);

const serviceForCode = (code: string) => ({TOWING:"transport",REPAIR:"roadside",MOBILE_CARWASH:"carwash",PERIODIC_SERVICE:"maintenance",INSPECTION:"inspection"}[code] || "roadside");
const onsiteCodes:Record<string,string>={maintenance:"PERIODIC_SERVICE",carwash:"MOBILE_CARWASH",inspection:"INSPECTION"};
const requestSlugs:Record<string,string>={transport:"towing",roadside:"repair",maintenance:"maintenance",carwash:"carwash",inspection:"inspection"};
const requestCodes:Record<string,string>={transport:'TOWING',roadside:'REPAIR',maintenance:'PERIODIC_SERVICE',carwash:'MOBILE_CARWASH',inspection:'INSPECTION'};
const services: Service[] = [
  { id: "roadside", name: "امداد خودرو", note: "همیشه در راه", category: "امداد" },
  { id: "transport", name: "حمل خودرو", note: "امن و مطمئن", category: "امداد" },
  { id: "maintenance", name: "سرویس دوره‌ای خودرو", note: "سرویس و نگهداری", category: "سرویس" },
  { id: "carwash", name: "کارواش سیار", note: "در محل شما", category: "سرویس" },
  { id: "diagnostic", name: "دیاگ سیار", note: "دیاگ، GPS و ریمپ", category: "هوشمند" },
  { id: "insurance", name: "خدمات بیمه", note: "بیمهٔ خودرو", category: "خودرو" },
  { id: "fines", name: "استعلام خلافی خودرو", note: "مشاهده ریز جرایم", category: "خودرو" },
  { id: "license", name: "استعلام نمره منفی گواهینامه", note: "وضعیت گواهینامه", category: "خودرو" },
  { id: "reminder", name: "یادآور سرویس خودرو", note: "هیچ‌چیز یادت نره", category: "سرویس" },
  { id: "tripcheck", name: "چک خودرو قبل سفر", note: "با خیال راحت برو", category: "سرویس" },
  { id: "expert", name: "ارتباط با کارشناس", note: "پاسخ تخصصی", category: "پشتیبانی" },
  { id: "inspection", name: "کارشناسی خودرو", note: "خرید مطمئن‌تر", category: "خودرو" },
];

const drawerItems: { label: string; view: View; icon: "wallet" | "history" | "market" | "auction" | "user" | "car" | "pin" | "gift" | "support" | "chat" }[] = [
  { label: "کیف پول", view: "wallet", icon: "wallet" },
  { label: "تاریخچه درخواست‌ها", view: "history", icon: "history" },
  { label: "استعلام‌ها", view: "inquiries", icon: "history" },
  { label: "فروشگاه لوازم یدکی", view: "store", icon: "market" },
  { label: "جمعه‌بازار لوازم یدکی", view: "market", icon: "market" },
  { label: "تالار فروش خودرو", view: "hall", icon: "auction" },
  { label: "چت تالار خودرو", view: "hallchat", icon: "chat" },
  { label: "حساب کاربری", view: "profile", icon: "user" },
  { label: "خودروهای من", view: "mycars", icon: "car" },
  { label: "آدرس‌های من", view: "addresses", icon: "pin" },
  { label: "دعوت از دوستان", view: "invite", icon: "gift" },
  { label: "تماس با پشتیبانی", view: "support", icon: "support" },
];

const heroSlides = [
  {
    id: "hero-roadside",
    image: "/slides/hero-roadside.jpg",
    tag: "امداد خودرو ۲۴ ساعته",
    title: "راه بیفت، چاره با ماست.",
    description: "هر وقت تو راه بمانی، امدادگرهای خودرو چاره سریع کنارت می‌رسند.",
    action: "درخواست امداد",
  },
  {
    id: "hero-carwash",
    image: "/slides/hero-carwash.jpg",
    tag: "سرویس و نگهداری",
    title: "ماشینت سرحال، مسیرت روشن.",
    description: "کارواش سیار و سرویس دوره‌ای، درست در محل خودت.",
    action: "دیدن خدمات سرویس",
  },
  {
    id: "hero-care",
    image: "/slides/hero-care.jpg",
    tag: "همه‌چیز برای ماشینت",
    title: "هرچیزی برای خودروت، یک‌جا.",
    description: "از قطعه و بیمه تا کارشناسی خودرو؛ فقط با چند لمس.",
    action: "شروع کن",
  },
];

const bannerSlides = [
  {
    id: "banner-parts",
    image: "/slides/banner-parts.jpg",
    tag: "جمعه‌بازار",
    title: "اولین جمعه‌بازار لوازم یدکی ایران",
    description: "تا ۱۰۰٪ تخفیف روی قطعات منتخب؛ جمعه‌ها، پر از چاره!",
  },
  {
    id: "banner-auction",
    image: "/slides/banner-auction.jpg",
    tag: "تالار خودرو",
    title: "تالار تخصصی فروش و مزایده خودرو",
    description: "خودروی بعدی‌ات را با خیال راحت پیدا کن.",
  },
  {
    id: "banner-coverage",
    image: "/slides/banner-coverage.jpg",
    tag: "پوشش گسترده",
    title: "پوشش تهران، کرج و کل شمال کشور",
    description: "هرجا که باشی، چاره نزدیک توست.",
  },
  {
    id: "banner-diagnostic",
    image: "/slides/banner-diagnostic.jpg",
    tag: "دیاگ هوشمند",
    title: "ماشینت را با گوشی دیاگ بزن",
    description: "عیب‌یابی هوشمند؛ ساده، سریع و همیشه در دسترس.",
  },
];

const bottomItems: { label: string; view: View; icon: "home" | "market" | "auction" | "user" }[] = [
  { label: "خانه", view: "home", icon: "home" },
  { label: "جمعه‌بازار", view: "market", icon: "market" },
  { label: "تالار خودرو", view: "hall", icon: "auction" },
  { label: "پروفایل", view: "profile", icon: "user" },
];





function PageTitle({ title, subtitle, onBack, action }: { title: string; subtitle?: string; onBack: () => void; action?: ReactNode }) {
  return (
    <div className="page-title-row">
      <div className="page-title-main">
        <button className="back-button" type="button" onClick={onBack} aria-label="بازگشت به صفحهٔ قبل"><Icon name="arrow-right" size={19} /></button>
        <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      </div>
      {action && <div className="page-title-action">{action}</div>}
    </div>
  );
}

function SectionTitle({ title, caption, action }: { title: string; caption?: string; action?: ReactNode }) {
  return (
    <div className="section-title-row">
      <div><h2>{title}</h2>{caption && <p>{caption}</p>}</div>
      {action}
    </div>
  );
}

function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("") || "ک";
  return <span className={`user-avatar${large ? " user-avatar--large" : ""}`} aria-hidden="true">{initials}</span>;
}

function HeroSlider({ onService, onExplore }: { onService: (service: Service) => void; onExplore: () => void }) {
  const [current, setCurrent] = useState(0);
  const total = heroSlides.length;

  useEffect(() => {
    const timer = window.setInterval(() => setCurrent((index) => (index + 1) % total), 6500);
    return () => window.clearInterval(timer);
  }, [total]);

  function handleAction() {
    if (current === 0) onService(services[0]);
    else if (current === 1) onService(services[2]);
    else onExplore();
  }

  return (
    <section className="hero-slider" aria-roledescription="carousel" aria-label="پیشنهادهای ویژه خودرو چاره">
      {heroSlides.map((slide, index) => (
        <article key={slide.id} className={`hero-slide${index === current ? " is-active" : ""}`} aria-hidden={index !== current}>
          <Image src={slide.image} alt="" fill sizes="(max-width: 760px) 100vw, 1320px" priority={index === 0} className="hero-slide-image" />
          <div className="hero-slide-veil" />
          <div className="hero-slide-copy">
            <span className="hero-slide-tag">{slide.tag}</span>
            <h2>{slide.title}</h2>
            <p>{slide.description}</p>
            <button className="hero-slide-cta" aria-haspopup={index === 1 ? "dialog" : undefined} type="button" tabIndex={index === current ? 0 : -1} onClick={handleAction}>
              <span>{slide.action}</span> <Icon name="arrow-left" size={16} />
            </button>
          </div>
        </article>
      ))}
      <div className="hero-slider-bullets">
        {heroSlides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            className={`slider-bullet${index === current ? " is-active" : ""}`}
            aria-label={`اسلاید ${index + 1} از ${total}`}
            aria-current={index === current}
            onClick={() => setCurrent(index)}
          />
        ))}
      </div>
    </section>
  );
}

function BannerStrip({ onAction }: { onAction: (index: number) => void }) {
  return (
    <section className="banner-strip-section" aria-label="پیشنهادهای ویژه خودرو چاره">
      <SectionTitle title="چاره‌های بیشتر برای ماشینت" caption="برای دیدن همهٔ پیشنهادها، افقی اسکرول کن." />
      <div className="banner-strip">
        {bannerSlides.map((slide, index) => (
          <article key={slide.id} className="banner-strip-card">
            <Image src={slide.image} alt="" fill sizes="(max-width: 640px) 80vw, 380px" className="banner-strip-image" />
            <div className="banner-strip-veil" />
            <div className="banner-strip-copy">
              <span className="banner-strip-tag">{slide.tag}</span>
              <h3>{slide.title}</h3>
              <p>{slide.description}</p>
              <button className="banner-slide-link" aria-haspopup={index > 1 ? "dialog" : undefined} type="button" onClick={() => onAction(index)}>
                <span>بیشتر ببین</span> <Icon name="arrow-left" size={14} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function ServiceCard({ service, onClick, delay }: { service: Service; onClick: () => void; delay?: number }) {
  return (
    <button className={`service-card service-card--${service.id}`} aria-haspopup={!serviceAvailable(service) ? "dialog" : undefined} type="button" onClick={onClick}>
      <ServiceIllustration type={service.id} size="md" delay={delay} />
      <span className="service-name">{service.name}</span>
      <span className="service-note">{service.note}</span>
    </button>
  );
}

function HomeView({
  onService,
  onNavigate,
  balance,
  latestRequest,
}: {
  onService: (service: Service) => void;
  onNavigate: (view: View) => void;
  onToast: (message: string) => void;
  balance: number;
  latestRequest?: AssistanceRequest | null;
}) {
  const showPendingFeature = usePendingFeature();
  const mainServices = services.slice(0, 4);
  const moreServices = services.slice(4);

  return (
    <div className="home-content">
      <section className="wallet-strip" aria-label="موجودی کیف پول">
        <span className="wallet-strip-icon"><ServiceIllustration type="wallet" size="md" /></span>
        <div className="wallet-strip-copy">
          <small>موجودی کیف پول</small>
          <strong>{balance.toLocaleString("fa-IR")} <em>تومان</em></strong>
        </div>
        <button className="wallet-strip-cta" type="button" onClick={() => onNavigate("wallet")}>
          افزایش موجودی <Icon name="plus" size={15} />
        </button>
        <span className="wallet-strip-glow" aria-hidden="true" />
      </section>

      <section className="bento-stats" aria-label="خلاصه وضعیت خودرو و خدمات">
        <button className="bento-main" type="button" onClick={() => onNavigate("history")}>
          <span className="bento-main-scene"><Image src="/slides/scene-iran-map.jpg" alt="" fill sizes="(max-width: 900px) 100vw, 780px" className="bento-main-image" /></span>
          <span className="bento-main-veil" aria-hidden="true" />
          <div className="bento-main-copy">
            <span className="bento-main-label"><i className="live-dot" /> وضعیت آخرین خدمت - امداد خودرو</span>
            <strong>{latestRequest ? requestStatus(latestRequest.status) : "هنوز درخواستی ثبت نشده"}</strong>
            <span className="bento-progress" role="progressbar" aria-valuenow={latestRequest ? ({ AWAITING_RESERVATION:0,PENDING: 20, ACCEPTED: 50, ARRIVED: 75, COMPLETED: 100, CANCELLED: 0, EXPIRED: 0 })[latestRequest.status] : 0} aria-valuemin={0} aria-valuemax={100} aria-label="پیشرفت آخرین خدمت">
              <span className="bento-progress-fill" style={{ width: `${latestRequest ? ({ AWAITING_RESERVATION:0,PENDING: 20, ACCEPTED: 50, ARRIVED: 75, COMPLETED: 100, CANCELLED: 0, EXPIRED: 0 })[latestRequest.status] : 0}%` }} />
            </span>
            <span className="bento-main-meta">{latestRequest ? new Date(latestRequest.createdAt).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" }) : "جزئیات درخواست‌های شما پس از ثبت نمایش داده می‌شود"}</span>
          </div>
          <span className="bento-scene-caption">همراه مطمئن شما از خرید تا تأمین خدمات خودرو</span>
        </button>

        <div className="bento-stack">
          <button className="bento-mini" type="button" onClick={() => onService(services[9])}>
            <span className="bento-mini-icon"><ServiceIllustration type="reminder" size="sm" delay={0.25} /></span>
            <span className="bento-mini-copy"><small>سرویس دوره‌ای</small><strong>برنامه سرویس</strong><span>مشاهده و ثبت سوابق</span></span>
          </button>
          <button className="bento-mini" type="button" onClick={() => onService(services[9])}>
            <span className="bento-mini-icon"><ServiceIllustration type="oil" size="sm" delay={0.55} /></span>
            <span className="bento-mini-copy"><small>سرویس روغن</small><strong>ثبت تعویض</strong><span>محاسبه موعد بعدی</span></span>
          </button>
        </div>
      </section>

      <section className="main-services-section">
        <SectionTitle title="خدمات اصلی خودرو چاره" caption="چهار خدمت پرطرفدار ما، همیشه آمادهٔ کمک به تو." />
        <div className="main-services-grid">
          {mainServices.map((service) => (
            <button key={service.id} className={`main-service-card main-service-card--${service.id}`} aria-haspopup={!serviceAvailable(service) ? "dialog" : undefined} type="button" onClick={() => onService(service)}>
                      <span className="main-service-art"><MainServiceIcon name={service.id}/></span>
              <strong>{service.name}</strong>
              <small>{service.note}</small>
            </button>
          ))}
        </div>
        <MainServiceShortcuts onSell={()=>onNavigate("hall")} onMarket={()=>onNavigate("market")} onStore={()=>onNavigate("store")}/>
      </section>

      <HeroSlider onService={onService} onExplore={() => document.getElementById("services")?.scrollIntoView({ behavior: "smooth" })} />

      <section className="services-section" id="services">
        <SectionTitle
          title="بقیه خدمات"
          caption="هر نیازی، فقط با چند لمس فاصله دارد."
          action={<span className="service-count"><Icon name="sparkles" size={12} /> {moreServices.length + 2} خدمت دیگر</span>}
        />
        <div className="services-grid">
          {moreServices.map((service, index) => <ServiceCard key={service.id} service={service} onClick={() => onService(service)} delay={index * 0.18} />)}
          <Link className="service-card service-card--parts-import" href="/imports/parts" aria-label="ثبت درخواست واردات قطعات خاص">
            <ServiceIllustration type="parts-import" size="md" delay={moreServices.length * 0.18} />
            <span className="service-partner-mark" aria-label="شریک تجاری: اوکیان"><span aria-hidden="true">O</span> اوکیان</span>
            <span className="service-name">واردات قطعات خاص</span>
            <span className="service-note">ثبت درخواست تأمین قطعه</span>
          </Link>
          <button className="service-card service-card--more" aria-haspopup="dialog" type="button" onClick={showPendingFeature}>
            <MoreDots3D delay={0.4} />
            <span className="service-name">بیشتر</span>
            <span className="service-note">خدمات بیشتر خودرو چاره</span>
          </button>
        </div>
      </section>

      <BannerStrip onAction={(index) => (index === 0 ? onNavigate("market") : index === 1 ? onNavigate("hall") : index === 3 ? onService(services[4]) : showPendingFeature())} />
    </div>
  );
}

function HistoryView({ onBack, onOpen }: { onBack: () => void; onOpen: (request: AssistanceRequest) => void }) {
  const [filter, setFilter] = useState("همه");
  const [requests, setRequests] = useState<AssistanceRequest[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    api<AssistanceRequest[]>("/requests", { signal: controller.signal }).then(setRequests).catch(() => {});
    return () => controller.abort();
  }, []);
  const rows = requests.map(request => ({ title: request.vehicleName, date: new Date(request.createdAt).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" }), status: request.status === "COMPLETED" ? "انجام‌شده" : request.status === "CANCELLED" ? "لغوشده" : request.status === "EXPIRED" ? "منقضی‌شده" : "در انتظار", kind: services.find(item=>item.id===serviceForCode(request.service))?.name || "خدمات خودرو", icon: (request.service === "TOWING" ? "transport" : "roadside") as ServiceId, id: request.id }));
  const filteredRows = filter === "همه" ? rows : rows.filter((row) => row.status === filter);
  return <div className="subpage"><PageTitle title="تاریخچهٔ درخواست‌ها" subtitle="همهٔ سرویس‌ها و پیگیری‌های تو اینجاست." onBack={onBack} /><div className="filter-tabs">{["همه", "در انتظار", "انجام‌شده"].map((item) => <button type="button" key={item} className={filter === item ? "is-active" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div><section className="panel-card history-list">{filteredRows.map((row) => <article className="history-row" key={row.id}><ServiceIllustration type={row.icon} size="sm" /><div className="history-details"><span>{row.kind}</span><strong>{row.title}</strong><small><Icon name="calendar" size={13} />{row.date}</small></div><span className={`status-pill${row.status === "انجام‌شده" ? " status-pill--done" : ""}`}><i />{row.status}</span><button className="row-more" type="button" aria-label="گزینه‌ها" disabled={row.status === "لغوشده"} onClick={() => { const request = requests.find(item => item.id === row.id); if (request) onOpen(request); }}><Icon name="more" size={20} /></button></article>)}</section><div className="history-note"><Icon name="sparkles" size={18} /><span>با ثبت درخواست جدید، جزئیات آن همین‌جا نمایش داده می‌شود.</span></div></div>;
}

function MarketView({ onBack }: { onBack: () => void; onToast: (message: string) => void }) { return <MarketStore onBack={onBack} />; }

function MyCarsView({ onBack, onToast }: { onBack: () => void; onToast: (message: string) => void }) {
  const [cars, setCars] = useState<Vehicle[]>([]);
  const [adding, setAdding] = useState(false);
  const [newCar, setNewCar] = useState("");
  const [plate, setPlate] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api<{ vehicles: Vehicle[] }>("/me", { signal: controller.signal }).then(user => setCars(user.vehicles || [])).catch(() => {});
    return () => controller.abort();
  }, []);
  async function addCar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    setBusy(true);
    try {
      const car = await api<Vehicle>("/me/vehicles", { method: "POST", body: { name: newCar.trim(), plate: plate.trim() } });
      setCars(items => [...items, car]); setNewCar(""); setPlate(""); setAdding(false); onToast("خودرو ثبت شد.");
    } catch (error) { onToast(errorMessage(error)); }
    finally { setBusy(false); }
  }
  return <div className="subpage"><PageTitle title="خودروهای من" subtitle="خودروهایت را اضافه کن تا خدمات دقیق‌تری بگیری." onBack={onBack} action={<button className="primary-button compact-button" type="button" onClick={() => setAdding((current) => !current)}><Icon name="plus" size={16} /> افزودن خودرو</button>} />
    {adding && <form className="add-inline-form" onSubmit={addCar}><input autoFocus placeholder="مثلاً تارا اتوماتیک · ۱۴۰۲" value={newCar} onChange={(event) => setNewCar(event.target.value)} required /><IranPlate value={plate} onChange={setPlate} /><button className="primary-button compact-button" type="submit" disabled={busy}>ثبت خودرو</button></form>}
    <div className="my-cars-grid">{cars.map((car, index) => <article className="my-car-card" key={`${car}-${index}`}><div className={`my-car-visual ${index % 2 ? "my-car-visual--blue" : ""}`}><span className="car-plate">{car.plate}</span><MiniCar variant={index % 2 ? "blue" : "silver"} /></div><div className="my-car-info"><span className="car-primary-label">خودروی اصلی{index === 0 ? "" : ""}</span><h2>{car.name}</h2><div className="my-car-meta"><span><Icon name="shield" size={14} />بیمهٔ شخص ثالث: ۱۲۰ روز</span><span><Icon name="clock" size={14} />سرویس بعدی: ۴۵ روز</span></div><div className="my-car-actions"><button type="button" className="car-action-main" onClick={() => onToast(`خودروی ${car.name} انتخاب شد`)}>انتخاب خودرو <Icon name="arrow-left" size={15} /></button><button type="button" className="icon-outline-button" onClick={() => onToast("ویرایش خودرو در نسخهٔ کامل فعال می‌شود")} aria-label="ویرایش"><Icon name="edit" size={17} /></button></div></div></article>)}</div>
    <button type="button" className="add-car-dashed" onClick={() => setAdding(true)}><span><Icon name="plus" size={22} /></span><strong>خودروی دیگری اضافه کن</strong><small>با اضافه کردن خودرو، پیشنهادهای بهتری بگیر.</small></button>
  </div>;
}

function AddressesView({ onBack, onToast }: { onBack: () => void; onToast: (message: string) => void }) {
  const [addresses, setAddresses] = useState([{ title: "خانه", address: "تهران، سعادت‌آباد، خیابان سرو غربی، پلاک ۲۴", label: "پیش‌فرض" }, { title: "محل کار", address: "تهران، ونک، خیابان گاندی، پلاک ۸", label: "" }]);
  const [showForm, setShowForm] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  function addAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!newAddress.trim()) return;
    setAddresses((items) => [...items, { title: "آدرس جدید", address: newAddress.trim(), label: "" }]); setNewAddress(""); setShowForm(false); onToast("آدرس جدید ذخیره شد");
  }
  return <div className="subpage"><PageTitle title="آدرس‌های من" subtitle="مقصدهای پرتکرارت را ذخیره کن." onBack={onBack} action={<button className="primary-button compact-button" type="button" onClick={() => setShowForm((current) => !current)}><Icon name="plus" size={16} /> افزودن آدرس</button>} />
    {showForm && <form className="add-inline-form" onSubmit={addAddress}><input autoFocus placeholder="آدرس کامل را وارد کن" value={newAddress} onChange={(event) => setNewAddress(event.target.value)} required /><button className="primary-button compact-button" type="submit">ذخیرهٔ آدرس</button></form>}
    <div className="address-grid">{addresses.map((item, index) => <article className="panel-card address-card" key={`${item.title}-${index}`}><div className="address-card-top"><span className="address-icon"><Icon name="pin" size={20} /></span>{item.label && <span className="default-address">{item.label}</span>}<button className="row-more" type="button" aria-label="ویرایش آدرس" onClick={() => onToast("ویرایش آدرس در نسخهٔ کامل فعال می‌شود")}><Icon name="more" size={20} /></button></div><h2>{item.title}</h2><p>{item.address}</p><div className="address-card-footer"><span><Icon name="location" size={14} /> محدودهٔ تهران</span><button type="button" onClick={() => onToast("این آدرس انتخاب شد")}>انتخاب آدرس <Icon name="arrow-left" size={14} /></button></div></article>)}</div>
  </div>;
}

function InviteView({ onBack, onToast }: { onBack: () => void; onToast: (message: string) => void }) {
  async function copyCode() {
    try { await navigator.clipboard.writeText("CHAREH-ARMAN"); onToast("کد دعوت کپی شد"); } catch { onToast("کد دعوت شما: CHAREH-ARMAN"); }
  }
  return <div className="subpage"><PageTitle title="دعوت از دوستان" subtitle="با هم، مسیرها آسوده‌تر می‌شوند." onBack={onBack} />
    <section className="invite-hero"><div className="invite-text"><span className="invite-eyebrow"><Icon name="gift" size={15} /> هدیه‌ای برای تو و دوستت</span><h2>دوستت را دعوت کن،<br /><em>چاره را شریک شو!</em></h2><p>با هر دعوت موفق، شما و دوستت از هدیه‌های ویژهٔ خودرو چاره بهره‌مند می‌شوید.</p><div className="invite-code"><span><small>کد دعوت اختصاصی تو</small><b dir="ltr">CHAREH-ARMAN</b></span><button type="button" onClick={copyCode}><Icon name="tag" size={17} /> کپی کد</button></div><button className="invite-share" type="button" onClick={() => onToast("لینک دعوت برای اشتراک‌گذاری آماده شد")}><Icon name="send" size={17} /> دعوت از دوستان</button></div><div className="invite-art"><span className="invite-art-circle"><Icon name="gift" size={74} /></span><span className="invite-spark invite-spark--one"><Icon name="sparkles" size={17} /></span><span className="invite-spark invite-spark--two"><Icon name="sparkles" size={22} /></span><span className="invite-confetti" /></div></section>
    <div className="invite-steps"><div><b>۰۱</b><strong>کدت را بفرست</strong><small>کد دعوت را با دوستت به اشتراک بگذار.</small></div><div><b>۰۲</b><strong>دوستت ثبت‌نام کند</strong><small>دوستت با کد تو وارد خودرو چاره می‌شود.</small></div><div><b>۰۳</b><strong>هدیه‌تان را بگیرید</strong><small>پاداش برای هر دوی شما فعال می‌شود.</small></div></div>
  </div>;
}


function TrustWarning() {
  return (
    <div className="trust-warning">
      <Icon name="shield" size={15} />
      <p>
        <strong>توجه:</strong> برای امنیت و آرامش شما، لطفاً فقط از امدادگرانی استفاده کنید که آرم و علائم رسمی خودرو چاره را دارند.
        تنها خدمات این امدادگران شامل گارانتی، پیگیری و حمایت کامل شرکت است؛ لطفاً از پذیرش امدادگران آزاد و بدون نشان خودداری کنید.
      </p>
    </div>
  );
}

function ServiceView({
  service,
  onBack,
  onToast,
  onRegister,
}: {
  service: Service;
  onBack: () => void;
  onToast: (message: string) => void;
  onRegister: (info: { car: string; problem: string; lat: number; lng: number; server: AssistanceRequest }) => void;
}) {
  const [entryFee,setEntryFee]=useState<{enabled:boolean;amount:number|null}|null>(null);
  useEffect(()=>{const c=new AbortController();api<{enabled?:boolean;items?:{service:string;amountToman:number}[]}>('/services/entry-fees',{signal:c.signal}).then(data=>{if(!c.signal.aborted)setEntryFee({enabled:!!data.enabled,amount:data.items?.find(row=>row.service===requestCodes[service.id])?.amountToman??null});}).catch(()=>{});return()=>c.abort();},[service.id]);
  const [car, setCar] = useState("");
  const [modelId, setModelId] = useState<string | null>(null);
  const [originPlace, setOriginPlace] = useState<Place | null>(null);
  const [destinationPlace, setDestinationPlace] = useState<Place | null>(null);
  const [estimate, setEstimate] = useState<{ key: string; value?: { priceToman: number | null; distanceMeters: number; pricingBreakdown: PricingBreakdown }; error?: string } | null>(null);
  const [plate, setPlate] = useState("");
  const [transportKind, setTransportKind] = useState("NISSAN");
  const [heavyTraffic, setHeavyTraffic] = useState(false);
  const [rainOrSnow, setRainOrSnow] = useState(false);
  const [hasExtraLoad, setHasExtraLoad] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(true);
  const [onsiteConfig,setOnsiteConfig]=useState<OnsiteConfig|null>(null);
  const onsiteCode=onsiteCodes[service.id];

  const pickOrigin = useCallback((lat: number, lng: number) => setCoords({ lat, lng }), []);
  const towingBody = service.id === "transport" && modelId && originPlace && destinationPlace && plate.trim().length >= 4 ? { vehicleName: car, vehicleModelId: modelId, vehiclePlate: plate.trim(), origin: { latitude: originPlace.latitude, longitude: originPlace.longitude }, destination: { latitude: destinationPlace.latitude, longitude: destinationPlace.longitude }, originPlaceId: originPlace.id, destinationPlaceId: destinationPlace.id, transportKind, heavyTraffic, rainOrSnow, hasExtraLoad } : null;
  const estimateKey = service.id==='transport'&&modelId&&originPlace&&destinationPlace?JSON.stringify({vehicleName:car,vehicleModelId:modelId,origin:{latitude:originPlace.latitude,longitude:originPlace.longitude},destination:{latitude:destinationPlace.latitude,longitude:destinationPlace.longitude},originPlaceId:originPlace.id,destinationPlaceId:destinationPlace.id,transportKind,heavyTraffic,rainOrSnow,hasExtraLoad}):null;
  useEffect(() => {
    if (!estimateKey) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      api<{ priceToman: number | null; distanceMeters: number; pricingBreakdown: PricingBreakdown }>("/requests/towing/estimate", { method: "POST", body: JSON.parse(estimateKey), signal: controller.signal })
        .then(value => { if (!controller.signal.aborted) setEstimate({ key: estimateKey, value }); })
        .catch(error => { if (!controller.signal.aborted) setEstimate({ key: estimateKey, error: errorMessage(error) }); });
    }, 500);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [estimateKey]);
  const currentEstimate = estimate?.key === estimateKey ? estimate : null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!serviceAvailable(service)) { onToast("ثبت درخواست این خدمت هنوز در سرور فعال نشده است."); return; }
    if(service.id==='transport'){
      if(!originPlace||!destinationPlace){onToast('مبدأ و مقصد را انتخاب کنید و منتظر نمایش نشانی هر دو نقطه بمانید.');return;}
      if(!modelId){onToast('مدل خودرو را از نتایج جست‌وجو انتخاب کنید.');return;}
      if(plate.trim().length<4){onToast('پلاک خودرو را کامل وارد کنید.');return;}
    }else if(!coords){onToast('موقعیت دریافت خدمت را انتخاب کنید.');return;}
    if (service.id === "transport" && !currentEstimate?.value) { onToast(currentEstimate?.error || "ابتدا نام خودرو و آدرس‌های مبدأ و مقصد را انتخاب کنید و منتظر محاسبه مبلغ بمانید."); return; }
    if(onsiteCode&&!onsiteConfig){onToast("خدمات موردنیاز را انتخاب کنید و منتظر محاسبهٔ قیمت بمانید.");return;}
    setBusy(true);
    try {
      const server = await api<AssistanceRequest>(`/requests/${requestSlugs[service.id]}`, { method: "POST", body: service.id === "transport" ? towingBody : { vehicleName: car.trim(), vehiclePlate: plate.trim(), origin: { latitude: coords!.lat, longitude: coords!.lng }, problem: problem.trim(),...(onsiteCode?onsiteConfig:{}) } });
      onRegister({ car, problem, lat: server.originLat, lng: server.originLng, server });
    } catch (error) { onToast(errorMessage(error)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="subpage service-request-page">
      <PageTitle title={service.name} subtitle={`ثبت درخواست ${service.name} با چند قدم ساده`} onBack={onBack} />

      <section className="service-hero">
        <Image
          src="/slides/service-hero.jpg"
          alt="بنر تمام‌عرض فرایند هوشمند امداد خودرو چاره"
          fill
          sizes="100vw"
          className="service-hero-image"
        />
      </section>

      <section className="panel-card service-request-card">
        <div className="request-heading">
          <span>درخواست خدمت</span>
          <h2>{onsiteCode?"خودرو و خدمات موردنیاز را مشخص کن":"خودرو و مشکل را مشخص کن"}</h2>
          <p>{service.id === "transport" ? "مبدأ و مقصد را با نام شهر و خیابان پیدا کن." : "موقعیت دریافت خدمت را روی نقشه انتخاب کن؛ بقیه‌اش با ما."}</p>
        </div>
        <form className="service-request-form" onSubmit={submit}>
          <div className="service-request-grid">
            <div className="request-fields">
              {service.id === "transport" ? <VehicleSearch value={car} modelId={modelId} onChange={value => { setCar(value); setModelId(null); }} onSelect={(model: VehicleModel) => { setCar(model.name); setModelId(model.id); }} /> : <label className="form-field"><span className="field-label">خودروی شما</span><span className="field-control"><input value={car} onChange={event => setCar(event.target.value)} placeholder="نام خودرو" minLength={2} maxLength={100} required /></span></label>}
              <IranPlate value={plate} onChange={setPlate} />
              {service.id === "transport" && <>
                <label className="form-field"><span className="field-label">نوع حمل خودرو</span><span className="field-control"><select value={transportKind} onChange={event => setTransportKind(event.target.value)}><option value="NISSAN">نیسان جرثقیل</option><option value="FLATBED">کفی خودروبر</option></select></span></label>
                <label className="check-label"><input type="checkbox" checked={heavyTraffic} onChange={event => setHeavyTraffic(event.target.checked)} /><span>ترافیک سنگین (۲۰٪ اضافه)</span></label>
                <label className="check-label"><input type="checkbox" checked={rainOrSnow} onChange={event => setRainOrSnow(event.target.checked)} /><span>برف یا باران (۲۰٪ اضافه)</span></label>
                <label className="check-label"><input type="checkbox" checked={hasExtraLoad} onChange={event => setHasExtraLoad(event.target.checked)} /><span>خودرو بار یا وزن اضافه دارد (توافقی)</span></label>
                <p className="form-notice">ورودی و کرایه هر کیلومتر بر اساس گروه خودرو محاسبه می‌شود. بین ساعت ۰۰ تا ۰۶ به وقت تهران ۲۰٪ اضافه می‌شود؛ درصد شرایط ویژه با هم جمع می‌شوند. خودروهای فاقد تعرفه مشخص، توافقی هستند.</p>
              </>}
              {onsiteCode&&<OnsiteOptions key={onsiteCode} service={onsiteCode} onConfigure={setOnsiteConfig}/>}
              {service.id === "roadside" && <p className="form-notice">ورودی تعمیر در محل برای همه خودروها ۸۰۰٬۰۰۰ تومان است. هزینه قطعات پس از بررسی خودرو جداگانه محاسبه می‌شود.</p>}
              <label className="form-field">
                <span className="field-label">{service.id === "transport" ? "توضیحات حمل (اختیاری)" : onsiteCode?"توضیحات تکمیلی (اختیاری)":"مشکل خودرو"}</span>
                <span className="field-control field-control--area">
                  <textarea value={problem} onChange={(event) => setProblem(event.target.value)} placeholder={onsiteCode?"زمان مناسب، شرایط محل یا توضیحات بیشتر…":"مثلاً: ماشین روشن نمی‌شود یا پنچر شده‌ام..."} rows={4} required={service.id === "roadside"} minLength={service.id === "roadside" ? 3 : undefined} maxLength={2000} />
                </span>
              </label>
            </div>
            <div className="request-map">
              <div className="map-frame">
                <div className="map-frame-head">
                  <span className="map-frame-badge"><Icon name="pin" size={15} /></span>
                  <div className="map-frame-titles">
                    <strong>موقعیت دریافت خدمت</strong>
                    <small>{service.id === "transport" ? "مبدأ را روی نقشه انتخاب کنید؛ استان و خیابان خودکار پیدا می‌شوند" : "روی نقشه بزنید یا موقعیت خود را پیدا کنید"}</small>
                  </div>
                  <span className="map-frame-tag"><Icon name="clock" size={12} /> امداد سریع</span>
                </div>
                {service.id === "transport" ? <MapAddressPicker label="مبدأ حمل" onSelect={setOriginPlace} /> : <LocationPickerMap onPick={pickOrigin} onToast={onToast} />}
                <div className="map-frame-foot">
                  <span><Icon name="shield" size={12} /> موقعیت شما فقط برای اعزام امدادگر استفاده می‌شود</span>
                  <span><Icon name="clock" size={12} /> حداکثر ۱۵ دقیقه تا رسیدن</span>
                </div>
              </div>
            </div>
          </div>
          {service.id === "transport" && <div className="request-map"><div className="map-frame"><div className="map-frame-head"><span className="map-frame-badge"><Icon name="pin" size={15} /></span><div className="map-frame-titles"><strong>مقصد حمل خودرو</strong><small>مقصد را روی نقشه انتخاب کنید</small></div></div><MapAddressPicker label="مقصد حمل" onSelect={setDestinationPlace} /></div></div>}
          {service.id === "transport" && estimateKey && <p className="form-notice" role="status">{currentEstimate?.error || (currentEstimate?.value ? `مسافت ${(currentEstimate.value.distanceMeters / 1000).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} کیلومتر · مبلغ ${currentEstimate.value.priceToman === null ? "توافقی" : `${currentEstimate.value.priceToman.toLocaleString("fa-IR")} تومان`}` : "در حال محاسبه مبلغ بر اساس مدل خودرو…")}</p>}
          {entryFee?.enabled&&<p className="form-notice">{entryFee.amount!=null?`ورودی رزرو و اجرت: ${entryFee.amount.toLocaleString('fa-IR')} تومان؛ هزینه توافقی نهایی به آن اضافه می‌شود. پس از ثبت اولیه، پرداخت آنلاین رزرو لازم است.`:'مبلغ ورودی این خدمت هنوز توسط مدیر تعیین نشده است.'}</p>}
          <button className="primary-button request-submit" type="submit" disabled={busy||!!entryFee?.enabled&&entryFee.amount==null} aria-busy={busy}>ثبت درخواست خدمت <Icon name="arrow-left" size={17} /></button>
        </form>
      </section>
      </div>

      {noticeOpen && service.id==="inspection"&&<InspectionChoice onChoose={()=>setNoticeOpen(false)}/>}
      {noticeOpen && service.id!=="inspection" && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="trust-modal-title" onClick={() => setNoticeOpen(false)}>
          <div className="modal-box" onClick={(event) => event.stopPropagation()}>
            <span className="modal-icon"><Icon name="shield" size={24} /></span>
            <h3 id="trust-modal-title">{service.id==="maintenance"?"سرویس دوره‌ای در محل":"نکته مهم امنیتی"}</h3>
            {service.id==="maintenance"&&<p>فقط لوازم محاسبه می‌گردد و اجرت تعویض رایگان است.</p>}
            <p>
              برای امنیت و آرامش شما، لطفاً فقط از امدادگرانی استفاده کنید که آرم و علائم رسمی خودرو چاره را دارند.
              تنها خدمات این امدادگران شامل گارانتی، پیگیری و حمایت کامل شرکت است؛ لطفاً از پذیرش امدادگران آزاد و بدون نشان خودداری کنید.
            </p>
            <button type="button" className="modal-confirm-btn" onClick={() => setNoticeOpen(false)}>{"فهمیدم"}</button>
          </div>
        </div>
      )}
    </>
  );
}

function WaitingView({
  request,
  onBack,
  onCancel,
  onReservationCancelled,
  onToast,
}: {
  request: SubmittedRequest;
  onBack: () => void;
  onCancel: () => void;
  onReservationCancelled: () => void;
  onToast: (message: string) => void;
}) {
  const [payOpen, setPayOpen] = useState(false);
  const [approving, setApproving] = useState(false);
  const live = useLiveRequest(request.server.id, request.server);
  const current = live.request || request.server;
  useEffect(()=>{if(['COMPLETED','CANCELLED','EXPIRED'].includes(current.status))window.dispatchEvent(new Event('khodrochare:request-finalized'));},[current.status]);
  const distance = live.tracking.distanceToOriginMeters;
  const distanceText = live.tracking.driver && distance !== undefined ? `${(distance / 1000).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} کیلومتر` : "—";

  return (
    <div className="waiting-page">
      <div className="page-title-row waiting-title-row">
        <div className="page-title-main">
          <button className="back-button" type="button" onClick={onBack} aria-label="بازگشت"><Icon name="arrow-right" size={19} /></button>
          <div><h1>{current.status === "AWAITING_RESERVATION" ? "در انتظار پرداخت رزرو" : current.status === "EXPIRED" ? "درخواست منقضی شد" : "در حال اعزام امدادگر"}</h1><p>{request.service.name} · {request.car}</p></div>
        </div>
      </div>

      <div className="map-frame">
        <div className="map-frame-head">
          <span className="map-frame-badge"><Icon name="pin" size={15} /></span>
          <div className="map-frame-titles">
            <strong>موقعیت شما روی نقشه</strong>
            <small>{requestStatus(current.status)}</small>
          </div>
          <span className="map-frame-tag"><Icon name="clock" size={12} /> {requestStatus(current.status)}</span>
        </div>
        <div className="waiting-map">
          <UserPinMap lat={request.lat} lng={request.lng} driver={live.tracking.driver} />
        </div>
        <div className="map-frame-foot">
          <span><Icon name="shield" size={12} /> امدادگر رسمی خودرو چاره</span>
          <span><Icon name="car" size={12} /> {live.tracking.driver ? distanceText : "در انتظار موقعیت تازه"}</span>
        </div>
      </div>

      <section className="waiting-sheet">
        {!!current.reservationRequiredToman&&<ReservationPayment request={current} onChanged={()=>{window.dispatchEvent(new Event('khodrochare:request-finalized'));onReservationCancelled();}}/>}
        <p>مبلغ نهایی: {current.payment?.amountToman != null ? current.payment.amountToman.toLocaleString("fa-IR") + " تومان" : current.priceToman != null && (!["REPAIR","PERIODIC_SERVICE"].includes(current.service) || current.partsApprovedToman != null) ? (current.priceToman + (current.partsApprovedToman || 0)).toLocaleString("fa-IR") + " تومان" : "پس از تأیید قطعات یا توافق قیمت مشخص می‌شود"}</p>
        {current.pricingBreakdown?.items&&<p>{current.pricingBreakdown.items.map(item=>item.name).join("، ")}</p>}
        {current.payment?.status==="VERIFIED"&&<p role="status">{current.payment.method==="CASH"?"پرداخت در محل تأیید شد؛ تسویه شده":"پرداخت تأیید شده است."}</p>}
        <div className="waiting-timer">
          <span className="waiting-timer-label">{requestStatus(current.status)}</span>
          <strong className="waiting-timer-digits">{distanceText}</strong>
          <span className="waiting-timer-sub">فاصله مستقیم امدادگر تا مبدأ · موقعیت زنده</span>
        </div>

        <article className="driver-card">
          <Image src="/slides/driver-avatar.jpg" alt="امدادگر خودرو چاره" width={56} height={56} className="driver-photo" />
          <div className="driver-info">
            <strong>{current.driverId ? current.driver?.fullName || "امدادگر درخواست شما" : "در انتظار پذیرش امدادگر"}</strong>
            <small>{requestStatus(current.status)}</small>
            <span className="driver-vehicle"><Icon name="car" size={13} /> {live.tracking.stale ? "موقعیت تازه در دسترس نیست" : current.driverId ? "موقعیت زنده امدادگر" : "هنوز امدادگری تخصیص داده نشده"}</span>
          </div>
          <div className="driver-side">
            <strong>{current.priceToman === null ? "توافقی" : (current.payment?.amountToman ?? current.priceToman + (current.partsApprovedToman || 0)).toLocaleString("fa-IR")} <small>تومان</small></strong>
            <small>{current.payment || current.partsApprovedToman != null || !["REPAIR","PERIODIC_SERVICE"].includes(current.service) ? "مبلغ نهایی خدمات و قطعات تأییدشده" : current.service==="PERIODIC_SERVICE"?"اجرت تعویض رایگان؛ لوازم پس از تأیید":"ورودی تعمیر در محل"}</small>
            {["REPAIR","PERIODIC_SERVICE"].includes(current.service) && <small>قطعات پس از بررسی خودرو محاسبه می‌شوند.</small>}
            {current.pricingBreakdown?.perKmToman && <small>ورودی {current.pricingBreakdown.baseToman?.toLocaleString("fa-IR")} + هر کیلومتر {current.pricingBreakdown.perKmToman.toLocaleString("fa-IR")} تومان</small>}
            {!!current.pricingBreakdown?.surchargePercent && <small>{current.pricingBreakdown.surchargePercent.toLocaleString("fa-IR")}٪ شرایط ویژه</small>}
            <div className="driver-actions">
              <button type="button" className="driver-call" onClick={() => onToast("تماس با امدادگر در نسخهٔ کامل فعال می‌شود.")}>
                <Icon name="phone" size={14} /> تماس
              </button>
              <button type="button" className="driver-chat" onClick={() => onToast("گفتگو با امدادگر در نسخهٔ کامل فعال می‌شود.")}>
                <Icon name="chat" size={14} /> چت
              </button>
            </div>
          </div>
        </article>

        {(!!current.reservationRequiredToman||["REPAIR","PERIODIC_SERVICE"].includes(current.service)) && current.partsQuoteToman != null && current.partsApprovedToman == null && <section className="parts-quote-panel"><p>قیمت نهایی قطعه یا خدمت به‌جز ورودی: {current.partsQuoteToman.toLocaleString("fa-IR")} تومان؛ مبلغ خدمت و قطعات پس از تأیید شما برای پرداخت آماده می‌شود.</p><button className="primary-button" type="button" disabled={approving} onClick={async () => { setApproving(true); try { await api(`/requests/${current.id}/parts-quote/approve`, { method: "POST", body: { version: current.partsQuoteVersion } }); onToast("مبلغ نهایی قطعه یا خدمت تأیید شد."); } catch (error) { onToast(errorMessage(error)); } finally { setApproving(false); } }}>تأیید مبلغ نهایی قطعه یا خدمت</button></section>}
        {payOpen && <PaymentDialog requestId={current.id} amountToman={current.priceToman} onClose={() => setPayOpen(false)} />}
        <button type="button" className="pay-button" disabled={current.status === "EXPIRED"||current.status==='AWAITING_RESERVATION'||((!!current.reservationRequiredToman||['REPAIR','PERIODIC_SERVICE'].includes(current.service))&&current.partsApprovedToman==null)} onClick={() => setPayOpen(true)}>
          <Icon name="wallet" size={16} /> پرداخت
        </button>

        <TrustWarning />
        {["COMPLETED", "CANCELLED", "EXPIRED"].includes(current.status) ? <button type="button" className="waiting-cancel" onClick={onBack}>بازگشت به خانه</button> : <button type="button" className="waiting-cancel" onClick={onCancel}>انصراف از درخواست</button>}
      </section>
    </div>
  );
}


export default function Dashboard({hallRoute}:{hallRoute?:HallRoute}={}) {
  const showPendingFeature = usePendingFeature();
  const router = useRouter();
  const ensureProfile = useCustomerProfileGate();
  const [selectedService, setSelectedService] = useState<Service>(services[0]);
  const [view, setView] = useState<View>(hallRoute?"hall":"home");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search), target = params.get("view");
    if (!["hall","support","reminder","market","store","wallet","profile","mycars","service","history","addresses","diagnostic","fines","license","inquiries"].includes(target || "")) return;
    if (target!=='profile'&&target!=='diagnostic'&&!ensureProfile('/home'+window.location.search)) return;
    const timer = window.setTimeout(() => {
      if(target==='service'){const service=services.find(row=>row.id===params.get('service'));if(!service||!serviceAvailable(service))return;if(service.id==='diagnostic'){setView('diagnostic');return;}if(service.id==='fines'){setView('fines');return;}if(service.id==='license'){setView('license');return;}setSelectedService(service);}
      setView(target as View);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ensureProfile]);

  

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  useEffect(()=>{if(drawerOpen)router.prefetch("/hall/chat");},[drawerOpen,router]);
  const [toast, setToast] = useState("");
  const unfinished=useUnfinishedRequest();
  const wallet = useWallet();
  const balance = wallet.data?.balanceToman || 0;
  const [request, setRequest] = useState<SubmittedRequest | null>(null);
  const [latestRequest, setLatestRequest] = useState<AssistanceRequest | null>(null);

  const user = useAuthenticatedUser();
  const userName = user?.fullName || "کاربر خودرو چاره";


  useEffect(() => {
    let cancelled = false;
    Promise.all([api<AssistanceRequest[]>("/requests"),new URLSearchParams(window.location.search).get('request')?api<AssistanceRequest>('/requests/'+encodeURIComponent(new URLSearchParams(window.location.search).get('request')!)).catch(()=>null):Promise.resolve(null)]).then(([rows,linked]) => {
      if (!cancelled) setLatestRequest(rows[0] || null);
      const target=new URLSearchParams(window.location.search).get('request');
      const active = linked||(target?rows.find(row=>row.id===target):null)||rows.find(row => ["AWAITING_RESERVATION","PENDING", "ACCEPTED", "ARRIVED"].includes(row.status));
      if (!cancelled && active && !hallRoute) {
        const service = services.find(s => s.id === serviceForCode(active.service))!;
        setRequest({ service, car: active.vehicleName, problem: active.problem || "", lat: active.originLat, lng: active.originLng, server: active });
        setView("waiting");
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [hallRoute]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3400);
  }

  function navigate(next: View) {
    if(hallRoute){router.push(next==='hallchat'?'/hall/chat':next==='home'?'/home':'/home?view='+next);return;}
    if(next!=="home"&&next!=="profile"&&next!=="diagnostic"&&!ensureProfile(next==='hallchat'?'/hall/chat':'/home?view='+next)){setDrawerOpen(false);return;}
    if(next === "hallchat"){setDrawerOpen(false);router.push("/hall/chat");return;}

    if(next!==view){const currentUrl=new URL(location.href);currentUrl.searchParams.delete("violationOrder");history.replaceState(history.state,"",currentUrl);}
    setView(next);
    setDrawerOpen(false);
    setToast("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openService(service: Service) {
    if(unfinished.request){unfinished.setOpen(true);return;}
    if(hallRoute){router.push('/home?view=service&service='+service.id);return;}
    if(service.id==="diagnostic"){navigate("diagnostic");return;}
    if(service.id==="fines"){navigate("fines");return;}
    if(service.id==="license"){navigate("license");return;}
    if (!serviceAvailable(service)) { showPendingFeature(); return; }
    if (service.id === "expert") { navigate("support"); return; }
    if (service.id === "reminder") { navigate("reminder"); return; }
    if(!ensureProfile('/home?view=service&service='+service.id))return;
    setSelectedService(service);
    navigate("service");
  }



  async function logout() {
    try { await backendLogout(); } catch (error) { notify(errorMessage(error)); }
    finally { router.replace("/"); }
  }
  async function cancelRequest() {
    if (!request) return;
    try {
      const cancelled = request.server.reservationRequiredToman ? await (async()=>{await api(`/requests/${request.server.id}/no-agreement`,{method:'POST',body:{}});return api<AssistanceRequest>(`/requests/${request.server.id}`);})() : await api<AssistanceRequest>(`/requests/${request.server.id}/status`, { method: "PATCH", body: { status: "CANCELLED" } });
      setLatestRequest(cancelled); setRequest(null); navigate("home"); notify("درخواست شما لغو شد.");
    } catch (error) { notify(errorMessage(error)); }
  }

  let content: ReactNode;
  switch (view) {
    case "home": content = <HomeView latestRequest={latestRequest} balance={balance} onService={openService} onNavigate={navigate} onToast={notify} />; break;
    case "fines": content = <VehicleViolations onBack={()=>navigate("home")} defaultMobile={user?.phone||""} defaultNationalCode={user?.nationalId||""}/>; break;
    case "license": content = <DrivingScoreInquiry onBack={()=>navigate("home")} defaultMobile={user?.phone||""} defaultNationalCode={user?.nationalId||""}/>; break;
    case "diagnostic": content = <DiagnosticOffer onBack={()=>navigate("home")}/>; break;
    case "wallet": content = <WalletPanel onBack={() => navigate("home")} />; break;
    case "inquiries": content = <InquiryHistory onBack={() => navigate("home")} />; break;
    case "history": content = <HistoryView onBack={() => navigate("home")} onOpen={server => { const service = services.find(item => item.id === serviceForCode(server.service))!; setRequest({ service, car: server.vehicleName, problem: server.problem || "", lat: server.originLat, lng: server.originLng, server }); navigate("waiting"); }} />; break;
    case "market": content = <MarketView onBack={() => navigate("home")} onToast={notify} />; break;
    case "store": content = <StoreShop onBack={() => navigate("home")} onMessage={notify} onMarket={()=>navigate("market")} />; break;
    case "hall": content = <CarHall initialRoute={hallRoute} onBack={() => navigate("home")} />; break;
    case "profile": content = <CustomerProfile onBack={() => navigate("home")} />; break;
    case "mycars": content = <MyCarsView onBack={() => navigate("home")} onToast={notify} />; break;
    case "addresses": content = <AddressesView onBack={() => navigate("home")} onToast={notify} />; break;
    case "invite": content = <InviteView onBack={() => navigate("home")} onToast={notify} />; break;
    case "support": content = <SupportTickets onBack={() => navigate("home")} />; break;
    case "reminder": content = <ServiceReminders onBack={() => navigate("home")} />; break;
    case "notifications": content = <NotificationInbox onBack={() => navigate("home")} />; break;
    case "service": content = <ServiceView key={selectedService.id} service={selectedService} onBack={() => navigate("home")} onToast={notify} onRegister={(info) => { setLatestRequest(info.server); setRequest({ service: selectedService, ...info }); navigate("waiting"); }} />; break;
    case "waiting": content = request
      ? <WaitingView request={request} onBack={() => navigate("home")} onToast={notify} onCancel={cancelRequest} onReservationCancelled={()=>{setLatestRequest({...request.server,status:'CANCELLED'});setRequest(null);navigate('home');notify('درخواست شما لغو شد.');}} />
      : <HomeView latestRequest={latestRequest} balance={balance} onService={openService} onNavigate={navigate} onToast={notify} />; break;
    default: content = <HomeView latestRequest={latestRequest} balance={balance} onService={openService} onNavigate={navigate} onToast={notify} />;
  }

  return (
    <div className="app-frame" dir="rtl">
      {user && <><NotificationPermission/><UnfinishedRequestNotice request={unfinished.request} open={unfinished.open} onClose={()=>unfinished.setOpen(false)} onContinue={server=>{const service=services.find(item=>item.id===serviceForCode(server.service))!;setRequest({service,car:server.vehicleName,problem:server.problem||'',lat:server.originLat,lng:server.originLng,server});navigate('waiting');}}/><LocationPermissionModal /><LocationTelemetry /></>}
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-menu-wrap"><button className={`menu-button${drawerOpen ? " menu-button--active" : ""}`} type="button" onClick={() => setDrawerOpen(true)} aria-label="باز کردن منو"><span /><span /><span /></button><span className="menu-word">منو</span></div>
          <button className="header-brand-button" type="button" onClick={() => navigate("home")} aria-label="بازگشت به خانه"><BrandLogo compact /></button>
          <div className="header-meta"><button className="header-profile-chip" type="button" onClick={() => navigate("profile")}><Avatar name={userName} /><span className="header-profile-text"><strong>{userName}</strong><small>کیف پول <b>{balance.toLocaleString("fa-IR")}</b></small></span></button><button className="notification-button" aria-haspopup={view === "home" ? "dialog" : undefined} type="button" onClick={() => view === "home" ? showPendingFeature() : navigate("notifications")} aria-label="اعلان‌ها"><Icon name="bell" size={20} />{view !== "home" && <i />}</button></div>
        </div>
      </header>

      <main className={`app-main${view === "home" ? " app-main--home" : ""}`} key={view}>{content}</main>

      <nav className="bottom-nav" aria-label="ناوبری اصلی">{bottomItems.flatMap((item, index) => [index === 2 ? <button key="roadside" className="bottom-nav-item bottom-nav-rescue" type="button" onClick={() => openService(services[0])} aria-label="درخواست امداد خودرو"><span className="bottom-nav-icon"><Image src="/khodrochare-symbol-transparent.webp" alt="" width={44} height={44} className="bottom-nav-brand-symbol" /></span><span>امداد خودرو</span></button> : null, <button className={`bottom-nav-item${view === item.view || (item.view === "market" && view === "market") || (item.view === "hall" && view === "hall") || (item.view === "profile" && view === "profile") ? " is-active" : ""}`} key={item.view} type="button" onClick={() => navigate(item.view)} aria-current={view === item.view ? "page" : undefined}><span className="bottom-nav-icon"><Icon name={item.icon} size={21} /></span><span>{item.label}</span></button>])}</nav>

      <div className={`drawer-backdrop${drawerOpen ? " is-visible" : ""}`} onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      <aside className={`app-drawer${drawerOpen ? " is-open" : ""}`} aria-label="منوی اصلی" aria-hidden={!drawerOpen}>
        <div className="drawer-header"><div className="drawer-user"><Avatar name={userName} large /><div><strong>{userName}</strong><span>خودروچاره‌ای عزیز</span><small><Icon name="wallet" size={13} /> موجودی کیف پول <b>{balance.toLocaleString("fa-IR")} تومان</b></small></div></div><button type="button" className="drawer-close" onClick={() => setDrawerOpen(false)} aria-label="بستن منو"><Icon name="close" size={18} /></button><div className="drawer-header-glow" /></div>
        <div className="drawer-content"><span className="drawer-section-label">خدمات و حساب من</span><nav className="drawer-nav">{drawerItems.map((item) => <button type="button" key={item.view} onClick={() => navigate(item.view)} className={view === item.view ? "is-current" : ""}><span className="drawer-nav-icon"><Icon name={item.icon} size={18} /></span><span>{item.label}</span><Icon name="chevron" size={15} className="drawer-arrow" /></button>)}<Link href="/imports/parts" onClick={()=>setDrawerOpen(false)}><span className="drawer-nav-icon"><Icon name="market" size={18}/></span><span>واردات قطعات خاص</span><Icon name="chevron" size={15} className="drawer-arrow"/></Link></nav><button className="drawer-logout" type="button" onClick={logout}><span><Icon name="logout" size={18} /></span>خروج</button><div className="drawer-footer"><BrandLogo compact /><span>خودرو چاره · نسخه ۱.۰.۰</span></div></div>
      </aside>

      <AssistantChat open={chatOpen} setOpen={open=>{if(open&&!ensureProfile("/home"))return;setChatOpen(open);}} />
      {toast && <div className="toast-message" role="status"><span><Icon name="check" size={17} /></span>{toast}<button type="button" onClick={() => setToast("")} aria-label="بستن پیام"><Icon name="close" size={15} /></button></div>}
    </div>
  );
}
