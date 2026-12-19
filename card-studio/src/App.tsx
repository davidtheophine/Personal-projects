import { HashRouter, Route, Routes } from "react-router-dom"
import { Gallery } from "@/routes/Gallery"
import { CardView } from "@/routes/CardView"
import { CardEditor } from "@/routes/CardEditor"

export function App() {
  return (
    <HashRouter>
      <div className="h-full">
        <Routes>
          <Route path="/" element={<Gallery />} />
          <Route path="/card/:slug" element={<CardView />} />
          <Route path="/card/:slug/edit" element={<CardEditor />} />
          <Route path="*" element={<Gallery />} />
        </Routes>
      </div>
    </HashRouter>
  )
}
