import { io } from "socket.io-client";
import { APP_ROLE } from "./role";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.khodrochare.ir/api/v1").replace(/\/$/, "");
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || new URL(API_BASE_URL).origin;
const SESSION_KEY = `khodrochare_${APP_ROLE.toLowerCase()}_session_v2`;
export type Place = { province?: string; id: string; label: string; city: string; street: string; latitude: number; longitude: number };
export type VehicleModel = { id: string; name: string; groupId: string; group: { id: string; title: string; nissanBaseToman: number | null; nissanPerKmToman: number | null; flatbedBaseToman: number | null; flatbedPerKmToman: number | null } };
export type Payment = {reservationToman?:number;method?:string;cashReportedAt?:string|null; gatewayMode?:"sandbox"|"live";id:string;status:"AWAITING_TRANSFER"|"SUBMITTED"|"VERIFIED"|"REJECTED"|"AWAITING_PAYMENT"|"GATEWAY_PENDING"|"SANDBOX_VERIFIED"|"REFUND_REQUIRED";serviceToman:number;partsToman:number;amountToman:number;commissionPercent:number;commissionToman:number;driverShareToman:number };
export type ServiceCode = "REPAIR" | "TOWING" | "MOBILE_CARWASH" | "PERIODIC_SERVICE" | "INSPECTION";
export type Vehicle = { id: string; name: string; plate: string };
export type User = { noDrivingLicense?:boolean; showroomAccess?:boolean; activityCity?: string | null; activityDistrict?: string | null; id: string; role: "CUSTOMER" | "DRIVER"; fullName: string; phone: string; nationalId: string | null; profileComplete?: boolean; hasPassword?: boolean; vehiclePlate?: string; vehicleType?: string; services: ServiceCode[]; identityDocumentId?: string; vehicles?: Vehicle[] };
export type Session = { token: string; expiresAt: string; user: User };
export type PricingBreakdown = {items?:{code:string;name:string}[];originalPriceToman?:number;discountPercent?:number; service: ServiceCode; baseToman: number | null; perKmToman?: number | null; distanceChargeToman?: number | null; surchargePercent?: number; totalToman: number | null; requiresAgreement: boolean; partsPricing?: string; vehicleGroup?: string; transportKind?: string };
export type AssistanceRequest = {reservationRequiredToman?:number; customer?: { fullName: string }; driver?: { fullName: string } | null; driverCommissionConfirmedAt?: string | null; operationsStartedAt?: string | null; payment?: { method?:string;cashReportedAt?:string|null; status: Payment["status"]; amountToman?: number; driverShareToman?: number; checkouts?: { id: string }[] } | null; id: string; customerId: string; driverId: string | null; service: ServiceCode; status: "AWAITING_RESERVATION" | "PENDING" | "ACCEPTED" | "ARRIVED" | "COMPLETED" | "CANCELLED" | "EXPIRED"; vehicleName: string; vehiclePlate: string; originAddress?: string | null; destinationAddress?: string | null; partsQuoteToman?: number | null; partsQuoteVersion?: number; partsApprovedToman?: number | null; problem: string | null; originLat: number; originLng: number; destinationLat: number | null; destinationLng: number | null; distanceMeters: number | null; distanceMethod: string | null; priceToman: number | null; pricingBreakdown?: PricingBreakdown | null; createdAt: string; updatedAt: string };
export type Tracking = { driver: { latitude: number; longitude: number; recordedAt: string } | null; stale?: boolean; distanceToOriginMeters?: number; distanceMethod?: string };
export type DocumentRef = { id: string; token: string };

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}
export const latinDigits = (v: string) => v.replace(/[۰-۹٠-٩]/g, d => String("۰۱۲۳۴۵۶۷۸۹".includes(d) ? "۰۱۲۳۴۵۶۷۸۹".indexOf(d) : "٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export function normalizePhone(v: string) {
  const digits = latinDigits(v).replace(/\D/g, "");
  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98")) return `0${digits.slice(2)}`;
  return digits.length === 10 && digits.startsWith("9") ? `0${digits}` : digits;
}
export function validNationalId(v: string) {
  const code = latinDigits(v);
  if (!/^\d{10}$/.test(code) || /^(\d)\1{9}$/.test(code)) return false;
  const remainder = [...code.slice(0, 9)].reduce((n, d, i) => n + Number(d) * (10 - i), 0) % 11;
  return Number(code[9]) === (remainder < 2 ? remainder : 11 - remainder);
}
export function clearSession() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem(SESSION_KEY);
    storage.removeItem("khodrochare_session_v1");
    storage.removeItem("khodrochare_users_v1");
  }
}
export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session: Session = JSON.parse(raw);
    if (session.user?.role !== APP_ROLE || !Number.isFinite(Date.parse(session.expiresAt)) || Date.parse(session.expiresAt) <= Date.now()) return null;
    return session;
  } catch { return null; }
}
export function saveSession(session: Session, remember: boolean) {
  if (session.user.role !== APP_ROLE) throw new ApiError("نوع حساب برای این اپلیکیشن معتبر نیست.", 403);
  clearSession();
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session));
}
export function updateSessionUser(user: User) {
  const session = getSession();
  if (session) saveSession({ ...session, user }, !!localStorage.getItem(SESSION_KEY));
}
function serverMessage(status: number, data: { error?: string; issues?: { path: (string | number)[] }[] }) {
  if (status === 400 && data.issues?.length) {
    const fields: Record<string, string> = { fullName: "نام و نام خانوادگی", phone: "شماره تماس", password: "رمز عبور (حداقل ۸ کاراکتر)", nationalId: "کد ملی", vehiclePlate: "پلاک خودرو", origin: "مبدأ", destination: "مقصد", problem: "مشکل خودرو", services: "خدمات", identityDocument: "مدرک هویتی", code:"کد تأیید پیامکی", challengeId:"درخواست تأیید شماره همراه" };
    return `اطلاعات ${fields[String(data.issues[0].path[0])] || "فرم"} معتبر نیست؛ مقدار واردشده را بررسی کنید.`;
  }
  if (status < 500 && typeof data.error === 'string' && /[\u0600-\u06ff]/.test(data.error)) return data.error.slice(0, 1000);
  const known: Record<string, string> = {
    "Upload a JPEG or PNG image (maximum 5 MB)": "بارگذاری مدرک انجام نشد؛ تصویر واضحی با فرمت JPG یا PNG انتخاب کنید.",
    "File too large": "حجم تصویر از حد مجاز بیشتر است؛ تصویر را دوباره انتخاب کنید تا خودکار کم‌حجم شود.",
    "Too many requests": "تعداد بارگذاری از این اینترنت موقتاً به سقف مجاز رسیده است؛ کمی بعد دوباره تلاش کنید.",
    "SMS provider not configured": "سرویس پیامک هنوز فعال نیست؛ هشدار داخل برنامه را بدون گزینه پیامک ثبت کنید.",
    "Market product not found": "این قطعه پیدا نشد یا دیگر فعال نیست.",
    "Market alert not found": "هشدار قیمت پیدا نشد.",
    "Market record already exists": "این رکورد قبلاً ثبت شده است.",
    "Operations must start before commission confirmation": "تأیید دریافت کمیسیون پس از شروع عملیات مجاز است.",
    "Approved parts quote required before operations": "ابتدا هزینه قطعات باید ثبت و توسط مشتری تأیید شود.",
    "Operations and driver commission confirmation required before completion": "ابتدا عملیات را شروع کنید و دریافت کمیسیون را تأیید کنید.",
    "Address search unavailable": "جست‌وجوی آدرس موقتاً در دسترس نیست؛ دوباره تلاش کنید.",
    "Address selection expired; search again": "اعتبار آدرس انتخاب‌شده تمام شده؛ دوباره جست‌وجو کنید.",
    "Vehicle model not found": "مدل خودرو پیدا نشد؛ دوباره از فهرست انتخاب کنید.",
    "Parts quote must be approved before payment": "ابتدا امدادگر باید هزینه قطعات را پس از بررسی ثبت کند و شما آن را تأیید کنید.",
    "Final service amount requires agreement": "ابتدا مبلغ نهایی خدمت باید مشخص و توافق شود.",
    "Bank reference already used": "این شماره پیگیری قبلاً ثبت شده است.",
    "Payment gateway unavailable": "ارتباط با زرین‌پال برقرار نشد؛ دوباره تلاش کنید.",
    "Payment gateway is not configured": "درگاه واقعی هنوز تنظیم نشده است.",
    "Payment gateway rejected the request": "زرین‌پال درخواست پرداخت را نپذیرفت.",
    "Payment request is being created": "درخواست پرداخت در حال ساخت است؛ چند لحظه دیگر تلاش کنید.",
    "Payment must be verified before completion": "پیش از پایان مأموریت، پرداخت نهایی باید تأیید شود.",
    "Payment was not verified": "پرداخت هنوز توسط زرین‌پال تأیید نشده است.",
    "Payment is already verified": "این پرداخت قبلاً تأیید شده است.",
    "Finish the existing payment attempt first": "ابتدا پرداخت قبلی را تکمیل یا لغو کنید.",
    "Contact support for payment refund before cancellation": "پرداخت شما ثبت شده یا در جریان است؛ برای لغو و پیگیری وجه با پشتیبانی تماس بگیرید.",
    "Parts quote requires inspection": "ثبت هزینه قطعات پس از رسیدن امدادگر و بررسی خودرو مجاز است.",
    "Parts quote changed; reload": "هزینه قطعات تغییر کرده؛ مبلغ جدید را بررسی کنید.",
    "Payment amount is already locked": "اطلاعات پرداخت صادر شده و تغییر مبلغ ممکن نیست؛ با پشتیبانی تماس بگیرید.",
    "Invalid phone or password": "شماره تماس یا رمز عبور درست نیست.",
    "Phone or national ID already registered for this role": "شماره تماس یا کد ملی قبلاً برای این نقش ثبت شده است.",
    "Request unavailable or unsupported service": "درخواست دیگر قابل پذیرش نیست یا با خدمات شما مطابقت ندارد.",
    "Driver already has an active request": "شما یک مأموریت فعال دارید.",
    "Send a fresh GPS location before accepting": "ابتدا موقعیت فعلی را با اجازه دسترسی به GPS ارسال کنید.",
    "Routing service unavailable or no drivable route": "محاسبه مسیر ممکن نشد؛ مبدأ و مقصد را بررسی و دوباره تلاش کنید.",
    "Invalid status transition": "تغییر وضعیت در این مرحله مجاز نیست.",
    "GPS timestamp is stale or in the future": "موقعیت قدیمی است؛ ساعت دستگاه و دسترسی GPS را بررسی کنید.",
  };
  if (data.error && known[data.error]) return known[data.error];
  return ({ 400: "اطلاعات ارسالی معتبر نیست.", 401: "نشست شما پایان یافته است؛ دوباره وارد شوید.", 403: "دسترسی به این عملیات مجاز نیست.", 404: "اطلاعات موردنظر پیدا نشد.", 409: "اطلاعات تغییر کرده است؛ دوباره بررسی کنید.", 429: "درخواست‌های زیادی ارسال شده؛ کمی صبر کنید.", 503: "سرویس موقتاً در دسترس نیست؛ دوباره تلاش کنید." } as Record<number, string>)[status] || "ارتباط با سرور با خطا روبه‌رو شد.";
}
export async function api<T>(route: string, options: { method?: string; body?: unknown; auth?: boolean; signal?: AbortSignal; responseType?: "blob"; timeoutMs?: number } = {}): Promise<T> {
  const { auth = true, method = "GET", body, signal, timeoutMs = 20000 } = options;
  const session = auth ? getSession() : null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${route}`, { method, cache: "no-store", credentials: "include", headers: { "X-App-Role": APP_ROLE, "X-Session-Persistence": localStorage.getItem(SESSION_KEY) ? "persistent" : session ? "browser" : "persistent", ...(body instanceof FormData ? {} : body === undefined ? {} : { "Content-Type": "application/json" }), ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}) }, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body), signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal });
    const data = response.status === 204 ? undefined : response.ok && options.responseType === "blob" ? await response.blob() : await response.json();
    if (!response.ok) {
      if (response.status === 401 && auth && getSession()?.token === session?.token) {
        clearSession();
        window.dispatchEvent(new Event("khodrochare:unauthorized"));
      }
      if (response.status === 403 && data?.code === 'PROFILE_INCOMPLETE') window.dispatchEvent(new Event('khodrochare:profile-required'));
      throw new ApiError(serverMessage(response.status, data || {}), response.status, data?.code || data?.error);
    }
    if (auth && response.ok) {
      const expiresAt = response.headers.get("X-Session-Expires-At");
      if (route === "/me" && data?.role === APP_ROLE) {
        saveSession({ token: session?.token || "", user: data, expiresAt: expiresAt || session?.expiresAt || new Date(Date.now() + 90 * 86400000).toISOString() }, !session || !!localStorage.getItem(SESSION_KEY));
      } else if (session && expiresAt) saveSession({ ...session, expiresAt }, !!localStorage.getItem(SESSION_KEY));
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError || signal?.aborted) throw error;
    throw new ApiError(controller.signal.aborted ? "زمان اتصال به سرور تمام شد؛ وضعیت درخواست را پیش از ارسال مجدد بررسی کنید." : "اتصال به سرور برقرار نشد؛ اینترنت خود را بررسی کنید.", 0);
  } finally { clearTimeout(timeout); }
}
export function login(phone: string, password: string, remember = true) {
  return api<Session>(`/auth/${APP_ROLE === "CUSTOMER" ? "customers" : "drivers"}/login`, { method: "POST", auth: false, body: { phone: normalizePhone(phone), password, remember } });
}
export async function uploadDocument(file: File): Promise<DocumentRef> {
  if (!file.type.startsWith("image/") || file.size <= 0 || file.size > 25 * 1024 * 1024) throw new ApiError("یک تصویر مدرک معتبر تا ۲۵ مگابایت انتخاب کنید.", 400);
  const prepared = await prepareImageForUpload(file);
  const form = new FormData(); form.append("file", prepared, prepared.name);
  const { id, token } = await api<DocumentRef>("/documents", { method: "POST", auth: false, body: form, timeoutMs: 60000 });
  return { id, token };
}

export async function prepareImageForUpload(file: File): Promise<File> {
  const maxEdge = 2400;
  const targetBytes = 3 * 1024 * 1024;
  if (file.type === "image/jpeg" && file.size <= targetBytes) return file;
  let source: CanvasImageSource;
  let sourceWidth: number;
  let sourceHeight: number;
  let releaseSource=()=>{};
  try {
    if (typeof createImageBitmap === "function") {
      const bitmap=await createImageBitmap(file);
      source=bitmap;sourceWidth=bitmap.width;sourceHeight=bitmap.height;releaseSource=()=>bitmap.close();
    } else {
      const url=URL.createObjectURL(file);
      try {
        const image=await new Promise<HTMLImageElement>((resolve,reject)=>{
          const candidate=new Image();candidate.onload=()=>resolve(candidate);candidate.onerror=()=>reject(new Error("decode"));candidate.src=url;
        });
        source=image;sourceWidth=image.naturalWidth;sourceHeight=image.naturalHeight;
      } finally { URL.revokeObjectURL(url); }
    }
  } catch { throw new ApiError("این تصویر در دستگاه قابل بازخوانی نیست؛ آن را به شکل JPG یا PNG ذخیره و دوباره انتخاب کنید.", 400); }
  try {
    const scale = Math.min(1, maxEdge / sourceWidth, maxEdge / sourceHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new ApiError("آماده‌سازی تصویر ممکن نشد؛ دوباره تلاش کنید.", 400);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    let blob: Blob | null = null;
    for (const quality of [0.92, 0.88, 0.84, 0.8]) {
      blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= targetBytes) break;
    }
    if (!blob) throw new ApiError("فشرده‌سازی تصویر انجام نشد؛ تصویر دیگری انتخاب کنید.", 400);
    if (file.type === "image/jpeg" && blob.size >= file.size) return file;
    if (blob.size > 5 * 1024 * 1024) throw new ApiError("حجم تصویر هنوز زیاد است؛ یک عکس کم‌حجم‌تر انتخاب کنید.", 400);
    const baseName = file.name.replace(/\.[^.]+$/, "") || "verification-document";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
  } finally { releaseSource(); }
}
export async function logout() {
  try { await api("/auth/logout", { method: "POST" }); } finally {
    clearSession();
    window.dispatchEvent(new Event("khodrochare:unauthorized"));
  }
}
const SAFE_FALLBACK_ERROR = "در انجام درخواست مشکلی پیش آمد؛ دوباره تلاش کنید.";
const TECHNICAL_ERROR = /(\n\s*at\s|https?:\/\/|\/api\/|\b(?:TypeError|ReferenceError|SyntaxError|ChunkLoadError|NetworkError|AbortError)\b|\b(?:ECONN|ERR_|stack|digest|token|bearer)\b|<\/?(?:html|script|body)|\{[^}]*\}|\b\d{3}\s+(?:internal|bad gateway|service unavailable)\b)/i;
function safeErrorText(value: unknown) {
  if (!(value instanceof Error)) return SAFE_FALLBACK_ERROR;
  if (value instanceof ApiError && value.status === 0) {
    return /زمان|مهلت/.test(value.message)
      ? "پاسخ سرور دیر رسید و زمان اتصال تمام شد؛ دوباره تلاش کنید."
      : typeof navigator !== "undefined" && navigator.onLine === false
        ? "اتصال اینترنت دستگاه قطع است؛ اینترنت را وصل کنید و دوباره تلاش کنید."
        : "اتصال به سرور برقرار نشد؛ اینترنت وصل است اما ممکن است سرور موقتاً پاسخ‌گو نباشد.";
  }
  const message = value.message.trim();
  if (/failed to fetch|fetch failed|networkerror|network request failed|load failed|internet/i.test(message)) return "اتصال اینترنت یا ارتباط با سرور برقرار نیست؛ اینترنت خود را بررسی کنید و دوباره تلاش کنید.";
  if (!message || message.length > 360 || TECHNICAL_ERROR.test(message)) return SAFE_FALLBACK_ERROR;
  if (/[\u0600-\u06ff]/.test(message)) return message;
  return SAFE_FALLBACK_ERROR;
}
export const errorMessage = safeErrorText;
export const appFailureMessage = (error: unknown) => safeErrorText(error);
export const requestStatus = (s: AssistanceRequest["status"]) => ({ AWAITING_RESERVATION:"در انتظار پرداخت رزرو", PENDING: "در انتظار امدادگر", ACCEPTED: "امدادگر در مسیر شماست", ARRIVED: "امدادگر به مبدأ رسیده است", COMPLETED: "درخواست انجام شد", CANCELLED: "درخواست لغو شد", EXPIRED: "مهلت پذیرش درخواست تمام شد" })[s];
export function openSocket() {
  const socket = io(SOCKET_URL, { autoConnect: false, withCredentials: true, auth: cb => cb({ token: getSession()?.token, role: APP_ROLE }) });
  socket.connect();
  return socket;
}
export function currentPosition(): Promise<{ latitude: number; longitude: number; recordedAt: string }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("موقعیت‌یابی در این مرورگر در دسترس نیست."));
    navigator.geolocation.getCurrentPosition(p => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, recordedAt: new Date(p.timestamp).toISOString() }), () => reject(new Error("برای پذیرش درخواست، دسترسی موقعیت مکانی را فعال کنید.")), { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
  });
}
