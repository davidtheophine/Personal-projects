import { createRoot } from 'react-dom/client'
import '../explorer/explorer.css'
import '../explorer/dials.css'
import '../explorer/shell.css'
import '../patterns/rig.css'
import './looks.css'
import Lab from '../lab/Lab.jsx'
import adapter from './adapter.jsx'

document.title = adapter.name
createRoot(document.getElementById('root')).render(<Lab adapter={adapter} />)
