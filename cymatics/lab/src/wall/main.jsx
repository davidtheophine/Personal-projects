import { createRoot } from 'react-dom/client'
import '../explorer/explorer.css'
import '../patterns/rig.css'
import './wall.css'
import Wall from './Wall.jsx'

createRoot(document.getElementById('root')).render(<Wall />)
