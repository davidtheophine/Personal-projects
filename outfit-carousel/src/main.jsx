import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// No StrictMode: double-mount duplicates the window-level wheel listener.
createRoot(document.getElementById('root')).render(<App />)
