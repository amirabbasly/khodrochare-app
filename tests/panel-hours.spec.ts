import {test,expect,type Page} from '@playwright/test';
const hours=Array.from({length:7},(_,day)=>({day,closed:day===6,allDay:false,start:'09:00',end:'18:00'}));
async function mock(page:Page){
 const actor={id:1,role:'admin',firstName:'مدیر',lastName:'نمونه',username:'admin'};
 await page.addInitScript(user=>{localStorage.setItem('kcrm.token','fixture');localStorage.setItem('kcrm.user',JSON.stringify(user));},actor);
 await page.route('**/api/**',r=>{const path=new URL(r.request().url()).pathname;
  if(path.endsWith('/auth/me'))return r.fulfill({json:{user:actor}});
  if(path.endsWith('/zones'))return r.fulfill({json:{items:[]}});
  if(path.endsWith('/partners/suggestions'))return r.fulfill({json:{proximityKnown:true,items:[{id:1,name:'تعمیرگاه نزدیک',city:'تهران',district:'غرب',address:'مرزداران خیابان نمونه',phone:'09121112222',workingHours:hours,reason:'محله فعالیت منطبق: مرزداران'}]}});
  if(path.endsWith('/rescuers/suggestions'))return r.fulfill({json:{items:[{id:1,fullName:'امدادگر نمونه',phone:'09123334444',workingHours:hours,source:'panel',rating:4.5,ratingSamples:10}],origin:{name:'مرزداران',city:'تهران'}}});
  return r.fulfill({json:{items:[],pagination:{page:1,total:0,totalPages:1,limit:20}}});
 });
}
test('workshop weekly schedule supports mobile, holidays, 24-hour and custom shifts',async({page})=>{
 await mock(page);await page.setViewportSize({width:390,height:844});await page.goto('http://localhost:3386/partners');await page.getByRole('button',{name:'ثبت مرکز جدید',exact:true}).click();const modal=page.getByRole('dialog');await modal.getByRole('checkbox',{name:/ثبت برنامه کاری/}).check();await expect(modal.locator('.hours-row')).toHaveCount(7);const first=modal.locator('.hours-row').first();await first.getByLabel('۲۴ ساعته',{exact:true}).check();await expect(first.locator('input[type=time]').first()).toBeDisabled();await first.getByLabel('۲۴ ساعته',{exact:true}).uncheck();await modal.getByLabel('شروع شنبه',{exact:true}).fill('20:00');await modal.getByLabel('پایان شنبه',{exact:true}).fill('06:00');await expect(modal.getByLabel('تعطیل',{exact:true}).last()).toBeChecked();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await modal.screenshot({path:test.info().outputPath('weekly-hours-mobile.png')});
});
test('garage dispatch shows suggested workshop with address, phone and weekly hours',async({page})=>{
 await mock(page);await page.goto('http://localhost:3386/loads');await page.getByRole('button',{name:/ثبت بار جدید/}).first().click();const form=page.getByRole('dialog');await form.locator('input[list="load-city-suggestions"]').fill('تهران');await form.getByPlaceholder('آدرس منزل امدادخواه (اختیاری)',{exact:true}).fill('مرزداران');await form.locator('select').filter({has:page.locator('option[value="garage_dispatch"]')}).selectOption('garage_dispatch');await form.getByRole('button',{name:'تعمیرگاه پیشنهادی',exact:true}).click();const result=page.getByRole('dialog',{name:'تعمیرگاه‌های پیشنهادی',exact:true});await expect(result).toContainText('تعمیرگاه نزدیک');await expect(result).toContainText('مرزداران خیابان نمونه');await result.getByText('مشاهده ساعت کاری',{exact:true}).click();await expect(result).toContainText('09:00 تا 18:00');await expect(result.getByRole('link',{name:'09121112222'})).toHaveAttribute('href','tel:09121112222');
});
