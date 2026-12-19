import { Brush, Image as ImageIcon, LayoutTemplate, Smile, Sparkles, Type } from "lucide-react"
import { cn } from "@/lib/utils"

export type ToolId = "template" | "text" | "photo" | "draw" | "sticker" | "finish"

const TOOLS: { id: ToolId; label: string; Icon: typeof Brush }[] = [
  { id: "template", label: "Template", Icon: LayoutTemplate },
  { id: "text", label: "Text", Icon: Type },
  { id: "photo", label: "Photo", Icon: ImageIcon },
  { id: "draw", label: "Draw", Icon: Brush },
  { id: "sticker", label: "Stickers", Icon: Smile },
  { id: "finish", label: "Finish", Icon: Sparkles },
]

export function ToolRail({ tool, onTool }: { tool: ToolId; onTool: (t: ToolId) => void }) {
  return (
    <div className="flex shrink-0 gap-1 overflow-x-auto border-border bg-card p-2 md:flex-col md:gap-2 md:border-r md:p-3">
      {TOOLS.map(({ id, label, Icon }) => (
        <button
          key={id}
          onClick={() => onTool(id)}
          className={cn(
            "flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-2 text-[11px] font-semibold transition md:min-w-0",
            tool === id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
          aria-pressed={tool === id}
        >
          <Icon className="h-5 w-5" strokeWidth={2.2} />
          {label}
        </button>
      ))}
    </div>
  )
}
