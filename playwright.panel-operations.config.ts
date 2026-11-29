import {defineConfig,devices} from '@playwright/test';
import path from 'node:path';
export default defineConfig({testDir:'./tests',testMatch:'panel-operations.spec.ts',outputDir:'service-update-test-results/panel-operations',workers:1,timeout:90000,expect:{timeout:15000},use:{...devices['Desktop Chrome'],channel:'chrome',trace:'retain-on-failure'},webServer:{command:'node ../node_modules/next/dist/bin/next start --port 3386',cwd:path.resolve(__dirname,'../khodrochare-operator-panel/frontend'),url:'http://localhost:3386',timeout:120000,reuseExistingServer:true}});
