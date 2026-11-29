import {test,expect,type Page} from '@playwright/test';
const root='http://localhost:3386',user={id:1,role:'admin',firstName:'مدیر',lastName:'تست',username:'admin'};
const rescuer={id:1,fullName:'امدادگر نمونه',firstName:'امدادگر',lastName:'نمونه',phone:'09121112233',vehicle:'نیسان',plate:'۱۲الف',workType:'transport',workTypeLabel:'حملی',isActive:true,cityName:'تهران',zoneName:'نیاوران',stats:{confirmed:9,cancelled:1,total:10},appUserId:'00000000-0000-4000-8000-000000000001',appVerificationStatus:'APPROVED',appVerified:true};
async function auth(page:Page){await page.addInitScript(user=>{localStorage.setItem('kcrm.token','test');localStorage.setItem('kcrm.user',JSON.stringify(user));},user);}
test('duplicate warning preserves form; suggested rescuer can be selected before confirming re-registration',async({page})=>{
 await auth(page);let posts=0,confirmed=0;
 await page.route('**/api/**',r=>{const p=new URL(r.request().url()).pathname;
  if(p.endsWith('/auth/me'))return r.fulfill({json:{user}});
  if(p.endsWith('/meta/zones'))return r.fulfill({json:{items:[{id:1,name:'نیاوران',cities:[{id:1,name:'تهران'}]}]}});
  if(p.endsWith('/rescuers/suggestions'))return r.fulfill({json:{origin:{name:'جماران',city:'تهران'},items:[{...rescuer,reason:'نزدیک‌ترین محدوده',distanceKm:1.2,rating:4.5,ratingSamples:10}]}});
  if(p.endsWith('/rescuers'))return r.fulfill({json:{items:[rescuer]}});
  if(p.endsWith('/loads')&&r.request().method()==='POST'){posts++;if(!r.request().postDataJSON().confirmExistingCustomer)return r.fulfill({status:409,json:{error:{code:'DUPLICATE_CUSTOMER',message:'این مشتری قدیمی است',details:[{field:'duplicateCustomer',message:'confirm'}]}}});confirmed++;return r.fulfill({status:201,json:{item:{id:5},message:'ثبت شد'}});}
  return r.fulfill({json:{items:[],pagination:{total:0,page:1,totalPages:1},summary:{},dayClosed:false}});
 });
 await page.goto(root+'/loads');await page.getByRole('button',{name:/ثبت بار جدید/}).first().click();const dialog=page.getByRole('dialog',{name:'ثبت بار جدید'});
 await dialog.getByPlaceholder('۰۹۱۲۳۴۵۶۷۸۹').fill('09122223333');await dialog.getByPlaceholder('مثلاً محمود رضایی').fill('مشتری نمونه');await dialog.getByPlaceholder('مثلاً پژو ۲۰۶').fill('پژو');await dialog.getByPlaceholder('مثلاً روشن نشدن خودرو').fill('خرابی');await dialog.getByPlaceholder('مثلاً محمودآباد').fill('تهران');await dialog.locator('input[list="load-zone-suggestions"]').fill('جماران');
 await dialog.getByRole('button',{name:'امدادگران پیشنهادی',exact:true}).click();const suggestions=page.getByRole('dialog',{name:'امدادگران پیشنهادی'});await expect(suggestions).toContainText('امدادگر نمونه');await expect(suggestions.locator('.dispatch-stars')).toBeVisible();await suggestions.getByRole('button',{name:'انتخاب امدادگر'}).click();
 await dialog.getByRole('button',{name:'ثبت بار',exact:true}).click();await expect(page.getByRole('dialog',{name:'این مشتری قدیمی است'})).toBeVisible();expect(confirmed).toBe(0);await page.getByRole('button',{name:'انصراف',exact:true}).click();await expect(dialog.getByPlaceholder('مثلاً محمود رضایی')).toHaveValue('مشتری نمونه');
 await dialog.getByRole('button',{name:'ثبت بار',exact:true}).click();await page.getByRole('button',{name:'بله، ثبت مجدد رکورد'}).click();await expect.poll(()=>confirmed).toBe(1);expect(posts).toBe(3);await expect(dialog).toHaveCount(0);
});
test('funnel appears first, summaries show only ten rows, complete statistics and verified driver column work',async({page})=>{
 await auth(page);const zones=Array.from({length:23},(_,i)=>({id:i+1,name:'محدوده '+i,total:23-i,confirmed:10,cancelled:2}));
 await page.route('**/api/**',r=>{const p=new URL(r.request().url()).pathname;
  if(p.endsWith('/auth/me'))return r.fulfill({json:{user}});
  if(p.endsWith('/stats/overview'))return r.fulfill({json:{range:{from:'2026-11-01',to:'2026-11-29'},totals:{loads:100,confirmed:70,completed:50,completedPaid:40,followUpDone:50,followUpNotDone:50},today:{total:1,confirmed:1,cancelled:0},counts:{rescuers:{active:1,total:1},operators:{active:1,total:1}},zones,cities:[],cancelReasons:[],problems:[],trend:[],workTypes:[],topRescuers:{},finance:{}}});
  if(p.endsWith('/rescuers'))return r.fulfill({json:{items:[rescuer],summary:{total:1,active:1},pagination:{page:1,limit:20,total:1,totalPages:1}}});
  return r.fulfill({json:{items:[]}});
 });
 await page.goto(root+'/dashboard');await expect(page.locator('.sales-funnel li')).toHaveCount(4);await expect(page.locator('.sales-funnel')).toContainText('پرداخت شده');const zoneCard=page.locator('.card').filter({has:page.getByRole('heading',{name:'بیشترین بار به تفکیک محدوده',exact:true})});await expect(zoneCard).toBeVisible();await expect(zoneCard.getByText('محدوده 10',{exact:true})).toHaveCount(0);await zoneCard.getByRole('link',{name:'مشاهده آمار کامل'}).click();await expect(page).toHaveURL(/statistics/);await expect(page.locator('tbody tr')).toHaveCount(20);await page.getByRole('button',{name:'بعدی',exact:true}).click();await expect(page.locator('tbody tr')).toHaveCount(3);
 await page.goto(root+'/rescuers');await expect(page.getByRole('columnheader',{name:'احراز اپلیکیشن'})).toBeVisible();await expect(page.getByRole('button',{name:'تأیید شده',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'یکپارچه‌سازی و حذف تکراری‌ها'})).toBeVisible();
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:test.info().outputPath('rescuers-mobile.png'),fullPage:true});
});

test('CRM sidebar collapses persistently and the driver account dialog is organized on desktop and mobile',async({page})=>{
 await auth(page);const driver={...rescuer,id:rescuer.appUserId,role:'DRIVER',fullName:'امدادگر نمونه',createdAt:new Date().toISOString(),services:['REPAIR'],nationalId:'1234567891',identityDocumentId:'doc',noDrivingLicense:true,verificationStatus:'APPROVED',verificationVersion:1,vehicleType:'نیسان',vehiclePlate:'نمونه',activityCity:'تهران',activityDistrict:'غرب'};
 await page.route('**/api/**',r=>{const p=new URL(r.request().url()).pathname;
  if(p.endsWith('/auth/me'))return r.fulfill({json:{user}});
  if(p.endsWith('/rescuers'))return r.fulfill({json:{items:[rescuer],summary:{total:1,active:1},pagination:{page:1,limit:20,total:1,totalPages:1}}});
  if(p.endsWith('/users/'+driver.id))return r.fulfill({json:{user:driver,balanceToman:700000,driverEarningsToman:900000,wallet:[],requests:[],tickets:[],activity:[]}});
  if(p.endsWith('/driver-verifications/'+driver.id))return r.fulfill({json:{user:driver,documents:[{id:'doc',verificationKind:'NATIONAL_ID',createdAt:new Date().toISOString()}]}});
  return r.fulfill({json:{items:[]}});
 });
 await page.setViewportSize({width:1440,height:1000});await page.goto(root+'/rescuers');const toggle=page.getByRole('button',{name:'منو',exact:true});await expect(toggle).toHaveAttribute('aria-expanded','true');const before=await page.locator('.content-area').boundingBox();await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','false');const after=await page.locator('.content-area').boundingBox();expect(after!.width-before!.width).toBeGreaterThan(200);await page.reload();await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(page.getByRole('link',{name:/مناطق اعزام/})).toHaveCount(0);
 await page.getByRole('button',{name:'مدیریت حساب و فعالیت',exact:true}).click();const modal=page.getByRole('dialog',{name:'حساب و احراز اپلیکیشن امدادگر'});await expect(modal.locator('.driver-account-hero')).toBeVisible();await expect(modal.getByRole('navigation',{name:'بخش‌های حساب امدادگر'})).toBeVisible();await expect(modal.getByLabel('نام و نام خانوادگی',{exact:true})).toBeVisible();await modal.getByRole('button',{name:'حساب و امنیت',exact:true}).click();await expect(modal.getByLabel('رمز جدید',{exact:true})).toBeVisible();await expect(modal.getByLabel('نام و نام خانوادگی',{exact:true})).not.toBeVisible();await page.screenshot({path:test.info().outputPath('driver-account-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});await modal.getByRole('button',{name:'احراز و مدارک',exact:true}).click();await expect(modal.getByLabel('نام و نام خانوادگی',{exact:true})).toBeVisible();expect(await modal.evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);await modal.locator('.modal-body').evaluate(el=>el.scrollTop=0);await page.screenshot({path:test.info().outputPath('driver-account-mobile.png'),fullPage:true});await modal.getByRole('button',{name:'بستن',exact:true}).click();await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','true');await page.keyboard.press('Escape');await expect(toggle).toHaveAttribute('aria-expanded','false');
 await page.goto(root+'/dispatch-regions');await expect(page.getByRole('heading',{name:/404/})).toBeVisible();
});
