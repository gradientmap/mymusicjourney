import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { useStore } from './store'
import * as actions from './actions'

// Only in local development: lets Claude inspect and drive the app for testing.
if (import.meta.env.DEV) Object.assign(window, { __store: useStore, __actions: actions })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
