import { createRoot } from 'react-dom/client'
import './explorer/explorer.css'
import Lab from './lab/Lab.jsx'
import adapter from './asset/adapter.jsx'

document.title = adapter.name
createRoot(document.getElementById('root')).render(<Lab adapter={adapter} />)
