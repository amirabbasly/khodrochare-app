import {test,expect} from '@playwright/test';
for(const driver of [false,true])for(const fresh of [false,true])test(`${driver?'driver':'customer'} OTP entry ${fresh?'new registration':'existing account'}`,async({page})=>{
 const port=driver?3385:3384,role=driver?'drivers':'customers';let verified=false;
 const user={id:'otp-user',role:driver?'DRIVER':'CUSTOMER',phone:'09120001111',fullName:'کاربر نمونه',profileComplete:!fresh,hasPassword:!fresh,vehicles:[],services:[],verificationStatus:'PENDING'};
 await page.route('**/socket.io/**',route=>route.abort());
 await page.route('**/api/v1/**',async route=>{const path=new URL(route.request().url()).pathname;
 if(path.endsWith(`/auth/${role}/otp/request`)){expect(route.request().postDataJSON()).toMatchObject({phone:user.phone,purpose:'REGISTER'});return route.fulfill({json:{challengeId:'otp-challenge',retryAfterSeconds:60,expiresInSeconds:300}});}
 if(path.endsWith(`/auth/${role}/otp/verify`)){const body=route.request().postDataJSON();expect(body.code).toBe('123456');if(driver)expect(body.access).toBe(true);verified=true;return route.fulfill({json:driver&&fresh?{registrationRequired:true,phone:user.phone,challengeId:'otp-challenge',expiresAt:new Date(Date.now()+300000).toISOString(),retryAfterSeconds:60}:{token:'a'.repeat(64),expiresAt:new Date(Date.now()+86400000).toISOString(),user}});}
 if(path.endsWith('/me'))return route.fulfill({status:verified?200:401,json:verified?user:{error:'unauthorized'}});
 if(path.endsWith('/requests/unresolved'))return route.fulfill({json:{request:null}});
 if(path.endsWith('/wallet'))return route.fulfill({json:{balanceToman:0,entries:[],mode:'live'}});
 return route.fulfill({json:[]});});
 await page.goto(`http://localhost:${port}/`);
 await expect(page.locator('input[name="otp-phone"]')).toBeVisible();await expect(page.locator('input[type=password]')).toHaveCount(0);
 await page.locator('input[name="otp-phone"]').fill('۰۹۱۲۰۰۰۱۱۱۱');await page.getByRole('button',{name:'دریافت کد تأیید',exact:true}).click();
 await page.locator('input[name="otp-code"]').fill('۱۲۳۴۵۶');await expect(page.getByRole('button',{name:/ارسال دوباره کد/})).toBeDisabled();await page.getByRole('button',{name:'تأیید و ورود',exact:true}).click();
 await expect(page).toHaveURL(fresh?(driver?/\/register$/:/\/complete-profile\?next=/):/\/home$/);
 if(driver&&fresh){await expect(page.locator('input[name=phone]')).toHaveValue(user.phone);await expect(page.locator('input[name=registration-code]')).toHaveValue('123456');expect(await page.evaluate(()=>localStorage.getItem('khodrochare_driver_session_v2'))).toBeNull();}
});
