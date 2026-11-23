import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Desktop entry point: runs the app inside Electron.
// Later wires: SystemClock + file Storage + real ProcessWatcher via IPC + native notifications.

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
