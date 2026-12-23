import type { ScreenProps } from "../frame/types"
import { Button, Card, Kbd, Row, Screen, Section, Title } from "../phone/kit"

/** A placeholder: a second screen, so Back, Next and the sidebar have somewhere to go. Replace it with yours */
export function Details({ go }: ScreenProps) {
  return (
    <Screen back={() => go("home")} footer={<Button onClick={() => go("home")}>Done</Button>}>
      <Title lede="A second screen, so Back, Next and the sidebar have somewhere to go.">Details</Title>
      <Section title="Shortcuts">
        <Card>
          <Row title="Comment" subtitle="Then click what it’s about" end={<Kbd>C</Kbd>} />
          <Row title="Previous or next screen" end={<><Kbd>←</Kbd><Kbd>→</Kbd></>} />
          <Row title="Hide the sidebar" end={<><Kbd>⌘</Kbd><Kbd>.</Kbd></>} />
          <Row title="Full screen" subtitle="Esc to leave" end={<><Kbd>⌘</Kbd><Kbd>\</Kbd></>} />
          <Row title="Light or dark chrome" end={<><Kbd>⌘</Kbd><Kbd>⇧</Kbd><Kbd>L</Kbd></>} />
        </Card>
      </Section>
    </Screen>
  )
}
