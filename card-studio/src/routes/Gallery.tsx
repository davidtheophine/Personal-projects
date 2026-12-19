import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { CardThumb } from "@/components/CardThumb"
import { isMine, listCards, onDataChanged, seedIfEmpty } from "@/data/cards"
import { cn } from "@/lib/utils"
import type { CardModel } from "@/state/cardModel"

function Badge({ card }: { card: CardModel }) {
  const mine = isMine(card.slug)
  const label = mine ? "Yours" : card.claimed ? "Claimed" : "Unclaimed"
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
        mine
          ? "bg-primary text-primary-foreground"
          : card.claimed
            ? "bg-accent text-accent-foreground"
            : "bg-muted text-muted-foreground",
      )}
    >
      {label}
    </span>
  )
}

export function Gallery() {
  const [cards, setCards] = useState<CardModel[]>([])

  useEffect(() => {
    let alive = true
    const refresh = () => listCards().then((c) => alive && setCards(c))
    seedIfEmpty().then(refresh)
    const off = onDataChanged(refresh)
    return () => {
      alive = false
      off()
    }
  }, [])

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Card Studio</h1>
        <p className="mt-2 text-muted-foreground">
          Find your card, tap <span className="font-semibold text-foreground">This is me</span>, and make it
          yours. Add words to your teammates' cards too.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {cards.map((card) => (
          <Link
            key={card.slug}
            to={`/card/${card.slug}`}
            className="group flex flex-col items-center gap-2 rounded-2xl p-2 transition hover:bg-card"
          >
            <div className="w-full overflow-hidden rounded-xl shadow-md transition group-hover:-translate-y-1 group-hover:shadow-xl">
              <CardThumb model={card} className="block h-auto w-full" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{card.fields.displayName || "Unnamed"}</span>
              <Badge card={card} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
