import type { ScreenProps } from "../frame/types"
import { Button, Card, Row, Screen, Section, Tile, Tiles, Title } from "../phone/kit"

/** A placeholder: what the frame gives a prototype. Replace it with yours */
const PARTS = [
  { icon: "list", title: "Screens", subtitle: "In the sidebar, grouped by moment" },
  { icon: "layers", title: "Versions", subtitle: "Tabs along the top, the latest open first" },
  { icon: "messages-square", title: "Comments", subtitle: "Press C, then click what it’s about" },
  { icon: "play", title: "Present", subtitle: "A link to share, every choice at its default" },
]

export function Home({ picks, go }: ScreenProps) {
  return (
    <Screen footer={<Button onClick={() => go("details")}>See the details</Button>}>
      <Title lede="A blank prototype, ready for its screens. Everything around the phone comes with it.">Your prototype</Title>
      <Section title="What comes with it">
        {/* data-part: the list's handle, for an iteration of it alone (src/prototype.tsx, `focus`) */}
        <div data-part="parts">
          {picks.layout === "tiles" ? (
            <Tiles>{PARTS.map((p) => <Tile key={p.title} {...p} />)}</Tiles>
          ) : (
            <Card>{PARTS.map((p) => <Row key={p.title} {...p} />)}</Card>
          )}
        </div>
      </Section>
      <Section title="Make it yours">
        <Card>
          <Row icon="file-text" title="src/prototype.tsx" subtitle="The title, versions, screens and choices" />
          <Row icon="smartphone" title="src/screens" subtitle="One file for each screen" />
        </Card>
      </Section>
    </Screen>
  )
}
