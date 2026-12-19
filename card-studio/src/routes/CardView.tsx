import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import CardScene from "@/scene/CardScene"
import { useBackTexture, useFrontTexture } from "@/scene/useCardTextures"
import { useCardResources } from "@/scene/useCardResources"
import {
  addDescription,
  claimCard,
  getCard,
  isMine,
  listDescriptions,
  onDataChanged,
  type Description,
} from "@/data/cards"
import type { CardModel } from "@/state/cardModel"

export function CardView() {
  const { slug = "" } = useParams()
  const [card, setCard] = useState<CardModel | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    const load = () => getCard(slug).then((c) => alive && setCard(c))
    load()
    const off = onDataChanged(load)
    return () => {
      alive = false
      off()
    }
  }, [slug])

  if (card === undefined)
    return <div className="grid h-full place-items-center text-muted-foreground">Loading…</div>
  if (card === null)
    return (
      <div className="grid h-full place-items-center gap-2 text-center">
        <p className="text-muted-foreground">That card doesn't exist.</p>
        <Link to="/" className="font-semibold text-primary">
          Back to the gallery
        </Link>
      </div>
    )
  return <CardViewInner key={card.slug} card={card} />
}

function CardViewInner({ card }: { card: CardModel }) {
  const resources = useCardResources(card)
  const front = useFrontTexture(card, resources)
  const back = useBackTexture()
  const navigate = useNavigate()
  const mine = isMine(card.slug)

  const [words, setWords] = useState<Description[]>([])
  const [text, setText] = useState("")
  const [author, setAuthor] = useState("")

  useEffect(() => {
    let alive = true
    const load = () => listDescriptions(card.id).then((w) => alive && setWords(w))
    load()
    const off = onDataChanged(load)
    return () => {
      alive = false
      off()
    }
  }, [card.id])

  const submitWord = async (e: React.FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    await addDescription(card.id, t, author.trim() || null)
    setText("")
  }

  const claim = async () => {
    await claimCard(card.slug)
    navigate(`/card/${card.slug}/edit`)
  }

  return (
    <div className="flex h-full flex-col md:flex-row">
      {/* 3D card */}
      <div className="relative h-[54vh] w-full bg-gradient-to-b from-muted/40 to-background md:h-full md:flex-1">
        <Link
          to="/"
          className="absolute left-4 top-4 z-10 flex items-center gap-1 rounded-full bg-card/80 px-3 py-1.5 text-sm font-semibold shadow backdrop-blur hover:bg-card"
        >
          <ArrowLeft className="h-4 w-4" /> Gallery
        </Link>
        <CardScene frontTexture={front} backTexture={back} finish={card.finish} />
      </div>

      {/* info + words */}
      <aside className="flex w-full flex-col gap-5 overflow-y-auto border-border bg-card p-5 md:w-96 md:border-l">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight">{card.fields.displayName || "Unnamed"}</h1>
            {mine && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">
                Yours
              </span>
            )}
          </div>
          {(card.fields.role || card.fields.team) && (
            <p className="text-sm text-muted-foreground">
              {[card.fields.role, card.fields.team].filter(Boolean).join(" · ")}
            </p>
          )}
          {card.fields.tagline && <p className="mt-1 text-sm italic">“{card.fields.tagline}”</p>}
        </div>

        {mine ? (
          <Link
            to={`/card/${card.slug}/edit`}
            className="rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Edit my card
          </Link>
        ) : (
          <button
            onClick={claim}
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {card.claimed ? "This is me (take it over)" : "This is me — claim & personalize"}
          </button>
        )}

        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Words from the team
          </h2>
          {words.length === 0 && <p className="text-sm text-muted-foreground">No words yet — add the first!</p>}
          <div className="flex flex-wrap gap-2">
            {words.map((w) => (
              <span
                key={w.id}
                className="rounded-full border border-border bg-background px-3 py-1 text-sm"
                title={w.author ? `— ${w.author}` : undefined}
              >
                {w.text}
                {w.author && <span className="ml-1 text-xs text-muted-foreground">— {w.author}</span>}
              </span>
            ))}
          </div>
          <form onSubmit={submitWord} className="space-y-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={140}
              placeholder="A word or title for them…"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="flex gap-2">
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={40}
                placeholder="Your name (optional)"
                className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="submit"
                className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background transition hover:opacity-90"
              >
                Add
              </button>
            </div>
          </form>
        </div>
      </aside>
    </div>
  )
}
