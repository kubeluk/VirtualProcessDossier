import './assets/main.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { createAppRouter } from './router'
import { registerExtension } from './extension'
import { stampForming } from './stamp-forming'

// The only place that connects the general UI with the use case. npm run dev:base leaves it out.
if (import.meta.env.MODE !== 'base') registerExtension(stampForming)
createApp(App).use(createPinia()).use(createAppRouter()).mount('#app')
