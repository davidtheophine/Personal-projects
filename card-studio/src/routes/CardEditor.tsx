import { useEffect, useState } from "react"
import { Link, Navigate, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Check, Download, Undo2 } from "lucide-react"
import CardScene from "@/scene/CardScene"
import { useBackTexture, useFrontTexture } from "@/scene/useCardTextures"
import { useCardResources } from "@/scene/useCardResources"
import { useCardModel } from "@/state/useCardModel"
import { EditorStage, type Selection } from "@/editor/EditorStage"
import { Inspector } from "@/editor/Inspector"
import { ToolRail, type ToolId } from "@/editor/ToolRail"
import type { BrushSettings } from "@/render/brushEngine"
import { getCard, isMine, saveCard } from "@/data/cards"
import { exportBoth } from "@/export/exportCard"
import { cn } from "@/lib/utils"
import type { CardModel } from "@/state/cardModel"

export function CardEditor() {
  const { slug = "" } = useParams()
  const [card, setCard] = useState<CardModel | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    getCard(slug).then((c) => alive && setCard(c))
    return () => {
      alive = false
    }
  }, [slug])

  if (card === undefined)
    return <div className="grid h-full place-items-center text-muted-foreground">Loading…</div>
  if (card === null) return <Navigate to="/" replace />
  if (!isMine(card.slug)) return <Navigate to={`/card/${card.slug}`} replace />
  return <EditorInner key={card.slug} initial={card} />
}

function EditorInner({ initial }: { initial: CardModel }) {
  const api = useCardModel(initial)
  const resources = useCardResources(api.model)
  const front = useFrontTexture(api.model, resources)
  const back = useBackTexture()
  const navigate = useNavigate()

  const [tool, setToolState] = useState<ToolId>("template")
  const [brush, setBrush] = useState<BrushSettings>({ type: "pen", color: "#ff5d8f", size: 22 })
  const [selected, setSelected] = useState<Selection>(null)
  const [mode, setMode] = useState<"edit" | "3d">("edit")
  const [saving, setSaving] = useState(false)

  const setTool = (t: ToolId) => {
    setToolState(t)
    if (t === "draw" || t === "sticker" || t === "photo") setMode("edit")
    if (t !== "sticker") setSelected(null)
  }

  const stageTool = tool === "draw" ? "draw" : "select"

  const save = async () => {
    setSaving(true)
    await saveCard(api.model)
    navigate(`/card/${api.model.slug}`)
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2">
        <Link
          to={`/card/${api.model.slug}`}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <span className="truncate font-bold">{api.model.fields.displayName || "Your card"}</span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={api.undo}
            disabled={!api.canUndo}
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" /> Undo
          </button>
          <div className="flex overflow-hidden rounded-lg border border-border text-sm font-semibold">
            <button
              onClick={() => setMode("edit")}
              className={cn("px-3 py-1.5", mode === "edit" ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              Edit
            </button>
            <button
              onClick={() => setMode("3d")}
              className={cn("px-3 py-1.5", mode === "3d" ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              3D
            </button>
          </div>
          <button
            onClick={() => exportBoth(api.model, resources)}
            className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-sm font-medium hover:bg-muted"
            title="Download print-ready PNGs"
          >
            <Download className="h-4 w-4" /> Export
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
          >
            <Check className="h-4 w-4" /> Save
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <ToolRail tool={tool} onTool={setTool} />
        <main className="relative min-h-0 flex-1 bg-gradient-to-b from-muted/40 to-background">
          {mode === "edit" ? (
            <EditorStage
              api={api}
              resources={resources}
              tool={stageTool}
              brush={brush}
              selected={selected}
              onSelect={setSelected}
            />
          ) : (
            <CardScene frontTexture={front} backTexture={back} finish={api.model.finish} />
          )}
        </main>
        <Inspector
          tool={tool}
          api={api}
          brush={brush}
          setBrush={setBrush}
          selected={selected}
          onSelect={setSelected}
        />
      </div>
    </div>
  )
}
