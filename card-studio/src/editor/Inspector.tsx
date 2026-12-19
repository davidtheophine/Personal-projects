import { useRef } from "react"
import { ArrowUp, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { TEMPLATES } from "@/render/templates"
import { FINISHES, FINISH_ORDER, type Finish } from "@/card/cardConfig"
import {
  BRUSHES,
  BRUSH_COLORS,
  type BrushSettings,
  type BrushType,
} from "@/render/brushEngine"
import { STICKERS } from "@/render/stickers"
import { downscaleToDataURL, loadOrientedBitmap } from "@/lib/media"
import type { CardModelApi } from "@/state/useCardModel"
import type { CardFields } from "@/state/cardModel"
import type { ToolId } from "./ToolRail"
import type { Selection } from "./EditorStage"

const FIELD_LABELS: Record<keyof CardFields, string> = {
  displayName: "Name",
  role: "Role",
  team: "Team",
  tagline: "Tagline",
}

interface InspectorProps {
  tool: ToolId
  api: CardModelApi
  brush: BrushSettings
  setBrush: (b: BrushSettings) => void
  selected: Selection
  onSelect: (s: Selection) => void
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </div>
  )
}

export function Inspector(props: InspectorProps) {
  return (
    <div className="w-full space-y-5 overflow-y-auto border-border bg-card p-4 md:w-80 md:shrink-0 md:border-l">
      {props.tool === "template" && <TemplatePanel {...props} />}
      {props.tool === "text" && <TextPanel {...props} />}
      {props.tool === "photo" && <PhotoPanel {...props} />}
      {props.tool === "draw" && <BrushPanel {...props} />}
      {props.tool === "sticker" && <StickerPanel {...props} />}
      {props.tool === "finish" && <FinishPanel {...props} />}
    </div>
  )
}

function TemplatePanel({ api }: InspectorProps) {
  return (
    <Section title="Template">
      <div className="grid grid-cols-2 gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            onClick={() => api.setTemplate(t.id)}
            className={cn(
              "flex items-center gap-2 rounded-xl border p-2 text-sm transition",
              api.model.templateId === t.id
                ? "border-primary ring-2 ring-primary"
                : "border-border hover:border-primary/50",
            )}
          >
            <span className="flex h-6 w-6 overflow-hidden rounded-md">
              {t.swatches.map((c) => (
                <span key={c} style={{ background: c }} className="flex-1" />
              ))}
            </span>
            <span className="font-medium">{t.name}</span>
          </button>
        ))}
      </div>
    </Section>
  )
}

function TextPanel({ api }: InspectorProps) {
  return (
    <Section title="Your details">
      {(Object.keys(FIELD_LABELS) as (keyof CardFields)[]).map((key) => (
        <label key={key} className="block">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">{FIELD_LABELS[key]}</span>
          {key === "tagline" ? (
            <textarea
              value={api.model.fields[key]}
              onChange={(e) => api.setField(key, e.target.value)}
              rows={2}
              maxLength={70}
              placeholder="A little something…"
              className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          ) : (
            <input
              value={api.model.fields[key]}
              onChange={(e) => api.setField(key, e.target.value)}
              maxLength={key === "displayName" ? 24 : 30}
              placeholder={FIELD_LABELS[key]}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          )}
        </label>
      ))}
    </Section>
  )
}

function PhotoPanel({ api }: InspectorProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const t = api.model.photo.transform

  async function onFile(file: File | undefined) {
    if (!file) return
    const src = await loadOrientedBitmap(file)
    const dataUrl = downscaleToDataURL(
      src as CanvasImageSource & { width: number; height: number },
      1000,
      "image/jpeg",
      0.85,
    )
    api.setPhoto(dataUrl)
  }

  return (
    <Section title="Photo">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />
      <button
        onClick={() => inputRef.current?.click()}
        className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
      >
        {api.model.photo.src ? "Replace photo" : "Upload photo"}
      </button>
      {api.model.photo.src && (
        <>
          <p className="text-xs text-muted-foreground">Drag the photo on the card to reposition it.</p>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              value={t.scale}
              onChange={(e) => api.setPhotoTransform({ scale: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </label>
          <button
            onClick={() => api.setPhoto(null)}
            className="flex w-full items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" /> Remove photo
          </button>
        </>
      )}
    </Section>
  )
}

function BrushPanel({ api, brush, setBrush }: InspectorProps) {
  return (
    <Section title="Draw">
      <div className="grid grid-cols-4 gap-2">
        {BRUSHES.map((b) => (
          <button
            key={b.type}
            onClick={() => setBrush({ ...brush, type: b.type as BrushType })}
            className={cn(
              "rounded-lg border px-2 py-2 text-xs font-semibold transition",
              brush.type === b.type
                ? "border-primary ring-2 ring-primary"
                : "border-border hover:border-primary/50",
            )}
          >
            {b.label}
          </button>
        ))}
      </div>
      <div>
        <span className="mb-1 block text-xs font-medium text-muted-foreground">Colour</span>
        <div className="flex flex-wrap gap-2">
          {BRUSH_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setBrush({ ...brush, color: c })}
              style={{ background: c }}
              className={cn(
                "h-7 w-7 rounded-full border transition",
                brush.color === c ? "ring-2 ring-primary ring-offset-2" : "border-black/10",
              )}
              aria-label={`colour ${c}`}
            />
          ))}
          <input
            type="color"
            value={brush.color}
            onChange={(e) => setBrush({ ...brush, color: e.target.value })}
            className="h-7 w-7 cursor-pointer rounded-full border border-black/10 bg-transparent p-0"
            aria-label="custom colour"
          />
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-muted-foreground">Size</span>
        <input
          type="range"
          min={4}
          max={80}
          step={1}
          value={brush.size}
          onChange={(e) => setBrush({ ...brush, size: Number(e.target.value) })}
          className="w-full accent-primary"
        />
      </label>
      <button
        onClick={() => api.setDrawing(null)}
        className="flex w-full items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <Trash2 className="h-4 w-4" /> Clear drawing
      </button>
    </Section>
  )
}

function StickerPanel({ api, selected, onSelect }: InspectorProps) {
  const sel = selected?.type === "sticker" ? api.model.stickers.find((s) => s.id === selected.id) : null
  return (
    <>
      <Section title="Add a sticker">
        <div className="grid grid-cols-6 gap-1.5">
          {STICKERS.map((s) => (
            <button
              key={s.id}
              onClick={() => onSelect({ type: "sticker", id: api.addSticker(s.id) })}
              className="flex aspect-square items-center justify-center rounded-lg text-2xl transition hover:bg-muted"
              title={s.label}
            >
              {s.emoji}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Tap to add, then drag it on the card.</p>
      </Section>
      {sel && (
        <Section title="Selected sticker">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Size</span>
            <input
              type="range"
              min={0.05}
              max={0.5}
              step={0.005}
              value={sel.scale}
              onChange={(e) => api.updateSticker(sel.id, { scale: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">Rotation</span>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={sel.rotation}
              onChange={(e) => api.updateSticker(sel.id, { rotation: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={() => api.bringStickerToFront(sel.id)}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
            >
              <ArrowUp className="h-4 w-4" /> Front
            </button>
            <button
              onClick={() => {
                api.removeSticker(sel.id)
                onSelect(null)
              }}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </div>
        </Section>
      )}
    </>
  )
}

function FinishPanel({ api }: InspectorProps) {
  return (
    <Section title="Finish">
      <div className="flex flex-col gap-2">
        {FINISH_ORDER.map((f: Finish) => (
          <button
            key={f}
            onClick={() => api.setFinish(f)}
            className={cn(
              "rounded-lg border px-3 py-3 text-left text-sm font-semibold transition",
              api.model.finish === f
                ? "border-primary ring-2 ring-primary"
                : "border-border hover:border-primary/50",
            )}
          >
            {FINISHES[f].label}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {f === "matte" ? "soft, no shine" : f === "glossy" ? "clear-coat shine" : "rainbow shimmer"}
            </span>
          </button>
        ))}
      </div>
    </Section>
  )
}
