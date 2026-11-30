import {mkdirSync} from 'node:fs'
mkdirSync('.local',{recursive:true})
import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'./tests',testMatch:'**/*.spec.ts',timeout:120000,workers:1,use:{baseURL:'http://localhost:5173',channel:'chrome',headless:true,trace:'retain-on-failure'},reporter:[['list'],['json',{outputFile:'.local/browser-report.json'}]],outputDir:'.local/browser-results'})
