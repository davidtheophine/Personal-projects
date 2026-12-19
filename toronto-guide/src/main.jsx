import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// No StrictMode: it double-mounts effects in dev, which would duplicate the
// window-level pointer listeners in the fold controller.
createRoot(document.getElementById('root')).render(<App />)
