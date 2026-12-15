import { test, expect, type Page } from "@playwright/test";

const endpoint = "https://api.khodrochare.ir/api/v1";
const makeUser = (role: "CUSTOMER" | "DRIVER") => ({ id: `${role}-user`, role, fullName: role === "CUSTOMER" ? "کاربر آزمایشی" : "امدادگر آزمایشی", phone: "09121234567", nationalId: "1234567891", services: ["REPAIR", "TOWING"], vehicleType: "نیسان", vehiclePlate: "12 ب 345 - 67", identityDocumentId: role === "DRIVER" ? "document-id" : null, vehicles: [] });
type TestPayment = { id: string; status: string; serviceToman: number; partsToman: number; amountToman: number; commissionPercent: number; commissionToman: number; driverShareToman: number; attempts: { bankReference: string; status: string }[] };
type TestUser = ReturnType<typeof makeUser>;
type TestRequest = { driverCommissionConfirmedAt?: string | null; operationsStartedAt?: string | null; payment?: { status: string } | null; id: string; status: string; service: string; customerId: string; driverId: string | null; vehicleName: string; vehiclePlate: string; originLat: number; originLng: number; destinationLat: number | null; destinationLng: number | null; distanceMeters: number | null; priceToman: number | null; originAddress?: string; destinationAddress?: string; partsQuoteToman?: number | null; partsApprovedToman?: number | null; partsQuoteVersion?: number; problem: string | null; createdAt: string; updatedAt: string };
function makeRequest(): TestRequest {
  return { id: "request-1", status: "PENDING", service: "REPAIR", customerId: "CUSTOMER-user", driverId: null, vehicleName: "پژو ۲۰۶", vehiclePlate: "12 ب 345 - 67", originLat: 35.7, originLng: 51.4, destinationLat: null, destinationLng: null, distanceMeters: null, priceToman: 800000, problem: "خودرو روشن نمی‌شود", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}
async function mockBackend(page: Page, user: TestUser, seed: TestRequest[] = []) {
  const calls: { route: string; method: string; body: Record<string, unknown> | null }[] = [];
  const state = { requests: seed, gps: false, cookieAuthenticated: false, payment: null as TestPayment | null };
  await page.route("**/socket.io/**", route => route.abort());
  await page.route("https://tile.openstreetmap.org/**", route => route.abort());
  await page.route(`${endpoint}/**`, async route => {
    const req = route.request();
    const suffix = new URL(req.url()).pathname.replace("/api/v1", "");
    const method = req.method();
    const body = req.headers()["content-type"]?.includes("application/json") ? req.postDataJSON() : null;
    calls.push({ route: suffix, method, body });
    const send = (data: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
    if (method === "OPTIONS") return route.fulfill({ status: 204 });
    if (suffix.includes("/login") || suffix.includes("/register")) return send({ token: "a".repeat(64), expiresAt: new Date(Date.now() + 86400000).toISOString(), user }, suffix.endsWith("register") ? 201 : 200);
    if (suffix !== "/documents" && req.headers().authorization !== `Bearer ${"a".repeat(64)}` && !state.cookieAuthenticated) return send({ error: "Authentication required" }, 401);
    if (suffix === "/me") { if (method === 'PATCH') user.fullName = String(body!.fullName); return send(user); }
    if (suffix === '/me/location') return route.fulfill({ status: 204 });
    if (suffix === '/locations/reverse') { const latitude = Number(body!.latitude), longitude = Number(body!.longitude); return send({ id: (longitude < 51.38 ? 'b' : 'a').repeat(64), label: longitude < 51.38 ? 'تهران، خیابان آزادی' : 'تهران، خیابان ولیعصر', province: 'تهران', city: 'تهران', street: longitude < 51.38 ? 'خیابان آزادی' : 'خیابان ولیعصر', latitude, longitude }); }
    if (suffix.endsWith('/commission-confirm')) { state.requests[0].driverCommissionConfirmedAt = new Date().toISOString(); return send(state.requests[0]); }
    if (suffix.endsWith('/operations/start')) { state.requests[0].operationsStartedAt = new Date().toISOString(); return send(state.requests[0]); }
    if (suffix === "/drivers/earnings") return send({ entries: [], totalToman: 0 });
    if (suffix === "/vehicle-models") return send([{ id: "vm_test206", name: "پژو ۲۰۶", groupId: "GROUP_1", group: { id: "GROUP_1", title: "گروه اول", nissanBaseToman: 1600000, nissanPerKmToman: 60000, flatbedBaseToman: 2000000, flatbedPerKmToman: 75000 } }]);
    if (suffix === "/locations/search") {
      const destination = new URL(req.url()).searchParams.get("q")?.includes("آزادی");
      return send([{ id: (destination ? "b" : "a").repeat(64), label: destination ? "تهران، خیابان آزادی" : "تهران، خیابان ولیعصر", city: "تهران", street: destination ? "خیابان آزادی" : "خیابان ولیعصر", latitude: destination ? 35.8 : 35.7, longitude: destination ? 51.3 : 51.4 }]);
    }
    if (suffix === "/requests/towing/estimate") return send({ priceToman: 2200000, distanceMeters: 10000, pricingBreakdown: { service: "TOWING", baseToman: 1600000, perKmToman: 60000, totalToman: 2200000, requiresAgreement: false } });
    if (suffix.endsWith("/parts-quote/approve")) { state.requests[0].partsApprovedToman = state.requests[0].partsQuoteToman; return send(state.requests[0]); }
    if (suffix.endsWith("/parts-quote")) { state.requests[0].partsQuoteToman = Number(body!.amountToman); state.requests[0].partsQuoteVersion = 1; state.requests[0].partsApprovedToman = null; return send(state.requests[0]); }
    if (suffix === "/wallet") return send({balanceToman:0,sandboxBalanceToman:0,mode:"sandbox",entries:[]});
    if (suffix.endsWith("/payment/checkout")||suffix === "/wallet/topups") return send({id:"checkout-test",mode:"sandbox",url:"https://sandbox.zarinpal.com/pg/StartPay/"+"S"+"1".repeat(35)});
    if (suffix.endsWith("/payment")) {
      if (method === "GET") return send(state.payment);
      const request = state.requests[0];
      if (request.service === "REPAIR" && request.partsApprovedToman == null) return send({ error: "Parts quote must be approved before payment" }, 409);
      const serviceToman = request.priceToman || 0; const partsToman = request.partsApprovedToman || 0;
      const amountToman = serviceToman + partsToman; const commissionPercent = request.service === "REPAIR" ? 30 : 20;
      state.payment = { id: "payment-1", status: "AWAITING_PAYMENT", serviceToman, partsToman, amountToman, commissionPercent, commissionToman: amountToman * commissionPercent / 100, driverShareToman: amountToman * (100 - commissionPercent) / 100, attempts: [] };
      return send(state.payment, 201);
    }
    if (suffix === "/documents") return send({ id: "c9a7152f-41d8-4fc5-a69c-6ae71152d474", token: "b".repeat(64), expiresInSeconds: 86400 }, 201);
    if (suffix === "/drivers/location") { state.gps = true; return send({ recordedAt: new Date().toISOString() }); }
    if (suffix === "/drivers/requests/available") return send(state.requests.filter(r => r.status === "PENDING").map(r => ({ id: r.id, service: r.service, vehicleName: r.vehicleName, originLat: r.originLat, originLng: r.originLng, destinationLat: r.destinationLat, destinationLng: r.destinationLng, distanceMeters: r.distanceMeters, priceToman: r.priceToman, createdAt: r.createdAt })));
    if (suffix === "/requests") return send(user.role === "DRIVER" ? state.requests.filter(r => r.driverId === user.id) : state.requests);
    if (suffix === "/requests/repair" || suffix === "/requests/towing") {
      const request = { ...makeRequest(), service: suffix.endsWith("towing") ? "TOWING" : "REPAIR", vehicleName: String(body!.vehicleName), vehiclePlate: String(body!.vehiclePlate), originAddress: "تهران، خیابان ولیعصر", destinationAddress: suffix.endsWith("towing") ? "تهران، خیابان آزادی" : undefined };
      state.requests.push(request); return send(request, 201);
    }
    if (suffix.endsWith("/accept")) {
      if (!state.gps) return send({ error: "Send a fresh GPS location before accepting" }, 409);
      state.requests[0].status = "ACCEPTED"; state.requests[0].driverId = user.id; return send(state.requests[0]);
    }
    if (suffix.endsWith("/status")) { state.requests[0].status = String(body!.status); return send(state.requests[0]); }
    if (suffix.endsWith("/tracking")) return send(state.requests[0]?.driverId ? { driver: { latitude: 35.71, longitude: 51.41, recordedAt: new Date().toISOString() }, distanceToOriginMeters: 1400, stale: false } : { driver: null });
    if (suffix.startsWith("/requests/")) return send(state.requests[0]);
    if (suffix === "/auth/logout") return route.fulfill({ status: 204 });
    return send({ error: "Unexpected test route" }, 404);
  });
  return { calls, state };
}
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.locator(".launch-splash").waitFor({ state: "detached" });
  if (url.endsWith("/home")) await dismissLocation(page);
}
async function dismissLocation(page: Page) {
  await expect(page.locator('dialog.location-permission')).toBeAttached();
  await page.waitForTimeout(150);
  const button = page.getByRole('button', { name: 'فعلاً ادامه بدون موقعیت', exact: true });
  if (await button.isVisible()) await button.click();
}
async function fillPlate(page: Page) {
  await page.getByLabel('دو رقم پلاک', { exact: true }).fill('12');
  await page.getByLabel('حرف پلاک', { exact: true }).selectOption('ب');
  await page.getByLabel('سه رقم پلاک', { exact: true }).fill('345');
  await page.getByLabel('کد ایران پلاک', { exact: true }).fill('67');
}
async function seedSession(page: Page, user: TestUser) {
  await page.addInitScript(({ user }) => {
    localStorage.setItem(`khodrochare_${user.role.toLowerCase()}_session_v2`, JSON.stringify({ token: "a".repeat(64), expiresAt: new Date(Date.now() + 86400000).toISOString(), user }));
  }, { user });
}

test("customer registration sends national ID and never stores a password", async ({ page }) => {
  const { calls } = await mockBackend(page, makeUser("CUSTOMER"));
  await open(page, "http://localhost:3310/register");
  await page.getByLabel("نام و نام خانوادگی", { exact: true }).fill("کاربر آزمایشی");
  await page.getByLabel("شماره تماس", { exact: true }).fill("۰۹۱۲۱۲۳۴۵۶۷");
  await page.getByLabel("کد ملی", { exact: true }).fill("۱۲۳۴۵۶۷۸۹۱");
  await page.getByLabel("رمز عبور", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "ساخت حساب کاربری" }).click();
  await expect(page).toHaveURL(/\/home$/);
  expect(calls.find(c => c.route === "/auth/customers/register")?.body).toMatchObject({ phone: "09121234567", nationalId: "1234567891" });
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  expect(stored).not.toContain("password123");
  await expect(page.locator(".header-profile-text strong")).toHaveText("کاربر آزمایشی");
});

test("customer repair persists before waiting and cancellation calls the server", async ({ page }) => {
  const user = makeUser("CUSTOMER");
  const { calls } = await mockBackend(page, user);
  await page.route('**/tile.openstreetmap.org/**', route => route.abort());
  await page.route('**/tile.openstreetmap.de/**', route => route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/c7sAAAAASUVORK5CYII=', 'base64') }));
  await seedSession(page, user);
  await open(page, "http://localhost:3310/home");
  await page.locator(".main-service-card--roadside").click();
  await page.getByRole("button", { name: "فهمیدم", exact: true }).click();
  await page.getByPlaceholder("نام خودرو", { exact: true }).fill("پژو ۲۰۶");
  await fillPlate(page);
  await page.locator("textarea").first().fill("خودرو روشن نمی‌شود");
  await expect(page.locator(".leaflet-container").first()).toBeVisible();
  await page.locator(".leaflet-container").first().click({ position: { x: 150, y: 170 } });
  await page.getByRole("button", { name: "ثبت درخواست خدمت" }).click();
  await expect(page.locator(".waiting-page")).toBeVisible();
  expect(calls.find(c => c.route === "/requests/repair")?.body).toMatchObject({ vehicleName: "پژو ۲۰۶", vehiclePlate: "12 ب 345 - 67", problem: "خودرو روشن نمی‌شود" });
  await expect(page.locator(".waiting-timer-digits")).toHaveText("—");
  await page.getByRole("button", { name: "انصراف از درخواست" }).click();
  await expect(page.locator(".waiting-page")).toHaveCount(0);
  expect(calls.find(c => c.route.endsWith("/status"))?.body).toEqual({ status: "CANCELLED" });
});

test("driver login, GPS, acceptance and status changes use real API contracts", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 35.71, longitude: 51.41 });
  const { calls, state } = await mockBackend(page, makeUser("DRIVER"), [{ ...makeRequest(), service: "TOWING" }]);
  await open(page, "http://localhost:3311/");
  await page.getByLabel("شماره تماس", { exact: true }).fill("09121234567");
  await page.getByLabel("رمز عبور", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "ورود به حساب" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await dismissLocation(page);
  await page.locator(".header-ready-switch").click();
  // Refresh the emulated fix after login: an earlier one can be older than
  // currentPosition's 10-second maximumAge by the time the page is ready.
  await context.setGeolocation({ latitude: 35.71, longitude: 51.41 });
  await expect.poll(() => state.gps, { timeout: 20000 }).toBe(true);
  await page.getByRole("button", { name: "تأیید و گرفتن بار" }).click();
  await expect(page.locator(".job-layout")).toBeVisible();
  expect(state.gps).toBe(true);
  expect(calls.find(c => c.route === "/drivers/location")?.body).toMatchObject({ latitude: 35.71, longitude: 51.41 });
  expect(calls.some(c => c.route === "/auth/drivers/login")).toBe(true);
  await page.locator(".job-actions .primary-button").click();
  await expect.poll(() => state.requests[0].status).toBe("ARRIVED");
  await page.locator(".job-actions .primary-button").click();
  await page.locator(".job-actions .primary-button").click();
  await expect.poll(() => state.requests[0].status).toBe("COMPLETED");
});

test("driver registration uploads a document and maps services to backend codes", async ({ page }) => {
  const { calls } = await mockBackend(page, makeUser("DRIVER"));
  await open(page, "http://localhost:3311/register");
  await page.getByLabel("نام و نام خانوادگی", { exact: true }).fill("امدادگر آزمایشی");
  await page.locator("#national-code").fill("1234567891");
  await page.locator("#vehicle-type").fill("نیسان");
  await page.getByLabel("دو رقم پلاک", { exact: true }).fill("12");
  await page.getByLabel("سه رقم پلاک", { exact: true }).fill("345");
  await page.getByLabel("کد استان پلاک", { exact: true }).fill("67");
  await page.locator(".service-picker-item").filter({ hasText: "تعمیر در محل" }).click();
  await page.locator('input[type="file"]').setInputFiles({ name: "identity.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII=", "base64") });
  await page.getByLabel("شماره تماس", { exact: true }).fill("09121234567");
  await page.getByLabel("رمز عبور", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "تکمیل ثبت‌نام و ورود" }).click();
  await expect(page).toHaveURL(/\/home$/);
  const payload = calls.find(c => c.route === "/auth/drivers/register")?.body;
  expect(payload).toMatchObject({ nationalId: "1234567891", vehicleType: "نیسان", services: ["REPAIR"], identityDocument: { token: "b".repeat(64) } });
  expect(payload).not.toHaveProperty("identityDocument.expiresInSeconds");
  expect(calls.some(c => c.route === "/documents")).toBe(true);
});

test("home without a backend session redirects to login", async ({ page }) => {
  await mockBackend(page, makeUser("CUSTOMER"));
  await page.goto("http://localhost:3310/home");
  await expect(page).toHaveURL("http://localhost:3310/");
});

test("towing selects map points, reverse resolves addresses and displays the database vehicle estimate", async ({ page }) => {
  const user = makeUser("CUSTOMER");
  const { calls } = await mockBackend(page, user);
  await seedSession(page, user);
  await open(page, "http://localhost:3310/home");
  await page.locator(".main-service-card--transport").click();
  await page.getByRole("button", { name: "فهمیدم", exact: true }).click();
  await page.getByPlaceholder("نام خودرو", { exact: true }).fill("۲۰۶");
  await page.getByRole("option", { name: "پژو ۲۰۶ · گروه اول" }).getByRole("button").click();
  await fillPlate(page);
  const maps = page.locator(".route-map-canvas.leaflet-container");
  await expect(maps).toHaveCount(1);
  await maps.click({ position: { x: 140, y: 145 } });
  await expect(page.locator(".route-step-tabs button:nth-child(2)")).toHaveClass(/is-active/);
  await maps.click({ position: { x: 210, y: 180 } });
  await expect(page.locator(".leaflet-route-pin")).toHaveCount(2);
  await expect(page.locator(".route-address-list p.is-selected")).toHaveCount(2);
  await expect(page.getByRole("status").filter({ hasText: "۲٬۲۰۰٬۰۰۰" })).toBeVisible();
  await expect(page.locator(".map-coords-chip")).toHaveCount(0);
  await page.getByRole("button", { name: "ثبت درخواست خدمت" }).click();
  await expect(page.locator(".waiting-page")).toBeVisible();
  const payload = calls.find(c => c.route === "/requests/towing")?.body;
  expect(payload).toMatchObject({ vehicleModelId: "vm_test206", vehicleName: "پژو ۲۰۶", originPlaceId: expect.any(String), destinationPlaceId: expect.any(String) });
  expect(payload).not.toHaveProperty("priceToman");
  expect(payload).not.toHaveProperty("problem");
});

test("server rejection keeps the customer on the request form", async ({ page }) => {
  const user = makeUser("CUSTOMER");
  await mockBackend(page, user);
  await page.route(`${endpoint}/requests/repair`, route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Unavailable" }) }));
  await seedSession(page, user);
  await open(page, "http://localhost:3310/home");
  await page.locator(".main-service-card--roadside").click();
  await page.getByRole("button", { name: "فهمیدم", exact: true }).click();
  await page.getByPlaceholder("نام خودرو", { exact: true }).fill("پژو ۲۰۶");
  await fillPlate(page);
  await page.locator("textarea").first().fill("خودرو روشن نمی‌شود");
  await expect(page.locator(".leaflet-container").first()).toBeVisible();
  await page.locator(".leaflet-container").first().click({ position: { x: 150, y: 170 } });
  await page.getByRole("button", { name: "ثبت درخواست خدمت" }).click();
  await expect(page.getByText("سرویس موقتاً در دسترس نیست؛ دوباره تلاش کنید.", { exact: true })).toBeVisible();
  await expect(page.locator(".waiting-page")).toHaveCount(0);
});

test("expired backend session clears credentials and redirects", async ({ page }) => {
  const user = makeUser("CUSTOMER");
  await mockBackend(page, user);
  await seedSession(page, user);
  await page.route(`${endpoint}/me`, route => route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Session expired" }) }));
  await page.goto("http://localhost:3310/home");
  await expect(page).toHaveURL("http://localhost:3310/");
  expect(await page.evaluate(() => localStorage.getItem("khodrochare_customer_session_v2"))).toBeNull();
});

test("accepted customer request restores server distance after reopening", async ({ page }) => {
  const user = makeUser("CUSTOMER");
  await mockBackend(page, user, [{ ...makeRequest(), status: "ACCEPTED", driverId: "DRIVER-user" }]);
  await seedSession(page, user);
  await open(page, "http://localhost:3310/home");
  await expect(page.locator(".waiting-page")).toBeVisible();
  await expect(page.locator(".waiting-timer-digits")).toContainText("۱٫۴");
  await expect(page.locator(".waiting-timer-label")).toHaveText("امدادگر در مسیر شماست");
});

for (const [role, port] of [["CUSTOMER", 3310], ["DRIVER", 3311]] as const) {
  test(`${role} location permission is requested once and stays dismissed after returning and reloading`, async ({ page, context }) => {
    const user = makeUser(role);
    const { calls } = await mockBackend(page, user);
    await seedSession(page, user);
    await page.addInitScript(() => { const original = navigator.permissions.query.bind(navigator.permissions); navigator.permissions.query = (descriptor: PermissionDescriptor) => descriptor.name === 'geolocation' ? Promise.resolve({ state: localStorage.getItem('khodrochare_location_choice_v2') === 'granted' ? 'granted' : 'prompt', onchange: null } as PermissionStatus) : original(descriptor); });
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 35.72, longitude: 51.42 });
    await page.goto(`http://localhost:${port}/home`);
    await page.locator(".launch-splash").waitFor({ state: "detached" });
    await expect(page.getByRole("dialog", { name: "دسترسی به موقعیت مکانی" })).toBeVisible();
    await page.getByRole("button", { name: "اجازه دسترسی به موقعیت", exact: true }).click();
    await expect(page.locator("dialog.location-permission")).not.toBeVisible();
    const position = await page.evaluate(() => JSON.parse(sessionStorage.getItem("khodrochare_location_v1") || "null"));
    expect(position.latitude).toBe(35.72);
    await expect.poll(() => calls.some(call => call.route === "/me/location" && call.method === "PUT")).toBe(true);
    await context.setGeolocation({ latitude: 35.73, longitude: 51.43 });
    await expect.poll(() => calls.some(call => call.route === "/me/location" && call.body?.latitude === 35.73), { timeout: 20000 }).toBe(true);

    await page.getByRole("button", { name: "بازگشت به خانه", exact: true }).click();
    await expect(page.locator("dialog.location-permission")).not.toBeVisible();
    await page.reload();
    await expect(page.locator("dialog.location-permission")).not.toBeVisible();
  });
  test(`${role} cookie session restores login without a saved bearer token`, async ({ page }) => {
    const { state } = await mockBackend(page, makeUser(role));
    state.cookieAuthenticated = true;
    await page.goto(`http://localhost:${port}/`);
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator("dialog.location-permission")).toBeVisible();
    const session = await page.evaluate(role => JSON.parse(localStorage.getItem(`khodrochare_${role.toLowerCase()}_session_v2`) || "null"), role);
    expect(session.user.role).toBe(role);
    expect(session.token).toBe("");
  });
}

test("driver service choices and complete Iran flag fit on mobile", async ({ page }, info) => {
  await mockBackend(page, makeUser("DRIVER"));
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "http://localhost:3311/register");
  await expect(page.locator(".plate-flag img")).toHaveAttribute("src", "/iran-flag.svg");
  expect(await page.locator(".plate-flag img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await page.locator(".service-picker").scrollIntoViewIfNeeded();
  await expect(page.locator(".service-picker-item")).toHaveCount(5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.locator(".service-picker").screenshot({ path: info.outputPath("driver-services-mobile.png") });
});

test("repair payment includes approved parts and opens the Zarinpal sandbox without marking it paid", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const user = makeUser('CUSTOMER');
  const request = { ...makeRequest(), status: 'ARRIVED', driverId: 'DRIVER-user', partsQuoteToman: 200000, partsQuoteVersion: 1, partsApprovedToman: null };
  const { state, calls } = await mockBackend(page, user, [request]);
  await seedSession(page, user);
  await open(page, 'http://localhost:3310/home');
  await page.getByRole('button', { name: 'تأیید مبلغ نهایی قطعه یا خدمت', exact: true }).click();
  await expect.poll(() => state.requests[0].partsApprovedToman).toBe(200000);
  await page.locator('.pay-button').click();
  const dialog = page.getByRole('dialog', { name: 'پرداخت آنلاین خدمات' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('شماره کارت', {exact:true})).toHaveCount(0);
  await expect(dialog.locator('.payment-breakdown')).toContainText('۱٬۰۰۰٬۰۰۰ تومان');
  await expect(dialog.locator('.payment-breakdown')).toContainText('۳۰۰٬۰۰۰ تومان');
  await expect(dialog.locator('.payment-breakdown')).toContainText('۷۰۰٬۰۰۰ تومان');
  expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  await dialog.screenshot({ path: info.outputPath('payment-mobile.png') });
  await page.route('https://sandbox.zarinpal.com/**', route=>route.fulfill({contentType:'text/html',body:'<h1>Zarinpal Sandbox</h1>'}));
  await dialog.getByRole('button', {name:'پرداخت با زرین‌پال',exact:true}).click();
  await expect(page).toHaveURL(/https:\/\/sandbox\.zarinpal\.com\/pg\/StartPay\/S/);
  expect(calls.find(c=>c.route.endsWith('/payment/checkout'))?.body).toHaveProperty('idempotencyKey');
  expect(state.payment?.status).toBe('AWAITING_PAYMENT');
});

test("driver can send an inspected parts quote for customer approval", async ({ page }) => {
  const user = makeUser('DRIVER');
  const { calls, state } = await mockBackend(page, user, [{ ...makeRequest(), status: 'ARRIVED', driverId: user.id }]);
  await seedSession(page, user);
  await open(page, 'http://localhost:3311/home');
  await page.getByRole('button', { name: 'باز کردن منو', exact: true }).click();
  await page.locator('.drawer-nav button').filter({ hasText: 'بارهای من' }).click();
  await page.getByRole('tab', { name: /در حال انجام/ }).click();
  await page.getByRole('button', { name: /ادامه.*بار/ }).click();
  await page.getByLabel('قیمت نهایی قطعه یا خدمت به‌جز ورودی (تومان)').fill('۲۰۰۰۰۰');
  await expect(page.getByLabel('قیمت نهایی قطعه یا خدمت به‌جز ورودی (تومان)')).toHaveValue('۲۰۰٬۰۰۰');
  await page.getByRole('button', { name: 'ثبت مبلغ نهایی قطعه یا خدمت', exact: true }).click();
  await expect.poll(() => state.requests[0].partsQuoteToman).toBe(200000);
  expect(calls.find(c => c.route.endsWith('/parts-quote'))?.body).toEqual({ amountToman: 200000 });
  await expect(page.getByRole('button', { name: 'انجام عملیات', exact: true })).toBeDisabled();
  state.requests[0].partsApprovedToman = 200000;
  await expect(page.getByRole('button', { name: 'انجام عملیات', exact: true })).toBeEnabled({ timeout: 12000 });
  await page.getByRole('button', { name: 'انجام عملیات', exact: true }).click();
  await expect.poll(() => state.requests[0].operationsStartedAt).toBeTruthy();
  await expect(page.getByRole('button', { name: 'انجام و پرداخت شد', exact: true })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'کمیسیون به من پرداخت کرد', exact: true }).check();
  await expect.poll(() => state.requests[0].driverCommissionConfirmedAt).toBeTruthy();
  expect(calls.find(call => call.route.endsWith('/commission-confirm'))?.body).toEqual({ confirmed: true });
  expect(state.requests[0].payment?.status).not.toBe('VERIFIED');
  await expect(page.getByRole('button', { name: 'انجام و پرداخت شد', exact: true })).toBeEnabled({ timeout: 12000 });
  await page.getByRole('button', { name: 'انجام و پرداخت شد', exact: true }).click();
  await expect.poll(() => state.requests[0].status).toBe('COMPLETED');
});

test('center rescue navigation and customer profile work on mobile', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const user = makeUser('CUSTOMER');
  const { calls } = await mockBackend(page, user);
  await seedSession(page, user);
  await open(page, 'http://localhost:3310/home');
  await expect(page.locator('.bottom-nav button')).toHaveCount(5);
  await expect(page.locator('.bottom-nav button').nth(2)).toHaveAttribute('aria-label', 'درخواست امداد خودرو');
  await page.getByRole('button', { name: 'درخواست امداد خودرو', exact: true }).click();
  await expect(page.locator('.iran-plate-field')).toBeVisible();
  await page.getByRole('button', { name: 'فهمیدم', exact: true }).click();
  await page.locator('.bottom-nav').getByRole('button', { name: 'پروفایل', exact: true }).click();
  await page.getByLabel('نام و نام خانوادگی', { exact: true }).fill('کاربر جدید خودرو چاره');
  await page.getByRole('button', { name: 'ذخیره نام', exact: false }).click();
  await expect(page.getByRole('status')).toHaveText('نام شما ذخیره شد.');
  expect(calls.find(c => c.route === '/me' && c.method === 'PATCH')?.body).toEqual({ fullName: 'کاربر جدید خودرو چاره' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('customer-profile-mobile.png') });
});

test('driver membership shows the real plate, blue pickup and level guide', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const user = makeUser('DRIVER');
  await mockBackend(page, user); await seedSession(page, user);
  await open(page, 'http://localhost:3311/home');
  await page.locator('.bottom-nav').getByRole('button', { name: 'پروفایل', exact: true }).click();
  const card = page.getByRole('link', { name: /امدادگر پایه خودرو چاره/ });
  await expect(card).toContainText(user.vehiclePlate);
  await expect(card.getByRole('img', { name: 'نیسان آبی امداد خودرو چاره' })).toBeVisible();
  await card.screenshot({ path: info.outputPath('driver-membership-mobile.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await card.click();
  await expect(page.getByRole('heading', { name: 'از امدادگر پایه تا امدادگر ارشد' })).toBeVisible();
});

test("completed request payment remains accessible from history after reopening", async ({ page }) => {
  const user = makeUser('CUSTOMER');
  await mockBackend(page, user, [{ ...makeRequest(), status: 'COMPLETED', driverId: 'DRIVER-user', partsQuoteToman: 0, partsApprovedToman: 0, partsQuoteVersion: 1 }]);
  await seedSession(page, user);
  await open(page, 'http://localhost:3310/home');
  await page.getByRole('button', { name: 'باز کردن منو', exact: true }).click();
  await page.locator('.drawer-nav button').filter({ hasText: 'تاریخچه' }).click();
  await page.getByRole('button', { name: 'گزینه‌ها', exact: true }).click();
  await page.locator('.pay-button').click();
  const dialog = page.getByRole('dialog', { name: 'پرداخت آنلاین خدمات' });
  await expect(dialog.locator('.payment-breakdown')).toContainText('۸۰۰٬۰۰۰ تومان');
  await expect(dialog.locator('.payment-breakdown')).toContainText('۲۴۰٬۰۰۰ تومان');
  await dialog.getByRole('button', { name: 'بستن', exact: true }).click();
  await page.getByRole('button', { name: 'بازگشت', exact: true }).click();
  await expect(page.locator('dialog.location-permission')).not.toBeVisible();
});


for(const role of ["CUSTOMER","DRIVER"] as const)test(`${role} wallet opens sandbox with the entered amount`,async({page})=>{
 const user=makeUser(role);const{calls}=await mockBackend(page,user);await seedSession(page,user);await open(page,role==='CUSTOMER'?'http://localhost:3310/home':'http://localhost:3311/home');
 await page.getByRole('button',{name:'باز کردن منو',exact:true}).click();await page.locator('.drawer-nav button').filter({hasText:'کیف پول'}).click();
 await expect(page.getByText('موجودی واقعی',{exact:true})).toBeVisible();await page.getByPlaceholder('مثلاً ۵۰۰٬۰۰۰').fill('۵۰٬۰۰۰');
 await page.route('https://sandbox.zarinpal.com/**',r=>r.fulfill({contentType:'text/html',body:'<h1>Zarinpal Sandbox</h1>'}));
 await page.getByRole('button',{name:'پرداخت آنلاین با زرین‌پال',exact:true}).click();await expect(page).toHaveURL(/sandbox\.zarinpal\.com\/pg\/StartPay/);
 expect(calls.find(c=>c.route==='/wallet/topups')?.body).toMatchObject({amountToman:50000});
});
