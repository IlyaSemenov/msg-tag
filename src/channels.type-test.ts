import { defineChannels } from "./channels"
import { mattermost } from "./formats/mattermost"
import { plain } from "./formats/plain"
import { joinMessages } from "./join-messages"
import type { Message } from "./message"
import { msg } from "./msg"
import { bold } from "./parts/bold"
import { italic } from "./parts/italic"
import { link } from "./parts/link"
import { quote } from "./parts/quote"

const { definePart, render } = defineChannels({
  mattermost,
  email: plain,
  push: message => ({ body: plain(message) }),
})
type Channel = keyof typeof render

const title = definePart<[text: string, url?: string]>({
  mattermost: (text, url) => (url ? link(text, url) : bold(text)),
  email: text => text,
  push: text => text,
})

const composed = msg`${bold(title("a", "b"))}${quote("c")}${Math.random() ? title("a") : ""}`
const joined = joinMessages([title("a"), "b", bold("c")], ", ")
export const annotated: Message<Channel>[] = [composed, joined, msg`plain`]
export const text: string = render.email(composed)
export const push: { body: string } = render.push(composed)
plain(msg`${bold("a")} ${link("b", "c")}`)

// @ts-expect-error A message with custom parts needs a channel.
plain(composed)

// @ts-expect-error Bold text keeps the channels of its content.
plain(bold(title("a")))

// @ts-expect-error Italic text keeps the channels of its content.
plain(italic(title("a")))

// @ts-expect-error A quote keeps the channels of its content.
plain(quote(title("a")))

// @ts-expect-error A joined message keeps the channels of its content.
plain(joinMessages([title("a"), "b"]))

// @ts-expect-error The channel is unknown.
render.sms(composed)

// @ts-expect-error The part does not describe the `push` channel.
definePart<[text: string]>({ mattermost: text => text, email: text => text })

// @ts-expect-error The argument of the part is a string.
title(42)

// @ts-expect-error Only strings and messages can be interpolated.
export const count = msg`${42}`

declare const formats: { email: typeof plain; sms?: typeof plain }
const optional = defineChannels(formats)
export const sms: string | undefined = optional.render.sms?.(msg`a`)
// @ts-expect-error The channel can be absent.
optional.render.sms(msg`a`)
// @ts-expect-error The part does not describe the optional `sms` channel.
optional.definePart({ email: () => "a" })

declare const dynamicFormats: Record<string, typeof plain>
const dynamic = defineChannels(dynamicFormats)
// @ts-expect-error The type of the formats does not name the channels that the part has to describe.
dynamic.definePart({ email: () => "a" })

declare const patternFormats: Record<`mail-${string}`, typeof plain>
const pattern = defineChannels(patternFormats)
// @ts-expect-error A pattern does not name the channels either.
pattern.definePart({})

const other = defineChannels({ sms: plain })
// @ts-expect-error The part belongs to other channels.
other.render.sms(title("a"))
