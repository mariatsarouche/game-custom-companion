import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Web entry point: runs the app in the browser demo.
// Later wires: SimulatedClock + localStorage Storage + fake ProcessWatcher (fast-forward).

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
