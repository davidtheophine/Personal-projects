import { createRoot } from 'react-dom/client'
import '../explorer/explorer.css'
import '../asset/fonts.css'
import './writer.css'
import Writer from './Writer.jsx'

createRoot(document.getElementById('root')).render(<Writer />)
