import { describe, expect, test } from "bun:test"

import { defineChannels } from "./channels"
import { mattermost } from "./formats/mattermost"
import { plain } from "./formats/plain"
import { joinMessages } from "./join-messages"
import type { Message } from "./message"
import { msg } from "./msg"
import { overrideParts } from "./override-parts"
import { bold } from "./parts/bold"
import { link } from "./parts/link"
import { quote } from "./parts/quote"

const { definePart, render } = defineChannels({ mattermost, email: plain, sms: plain })

const title = definePart<[text: string, url?: string]>({
  mattermost: (text, url) => (url ? link(text, url) : bold(text)),
  email: text => `“${text}”`,
  sms: text => `"${text}"`,
})

const comment = definePart<[reason: string | Message<keyof typeof render>]>({
  mattermost: reason => quote(msg`Comment: ${reason}`),
  email: reason => msg` Comment: “${reason}”`,
  sms: () => "",
})

describe("definePart", () => {
  test("renders a part differently for each channel", () => {
    const message = msg`Opened ${title("Crash on startup", "https://x.org")}.${comment("Urgent")}`

    expect(render.mattermost(message)).toBe(
      "Opened [Crash on startup](https://x.org).\n> Comment: Urgent",
    )
    expect(render.email(message)).toBe("Opened “Crash on startup”. Comment: “Urgent”")
    expect(render.sms(message)).toBe('Opened "Crash on startup".')
  })

  test("escapes the text that a part returns", () => {
    const stars = definePart({ mattermost: () => "**", email: () => "**", sms: () => "**" })

    expect(render.mattermost(stars())).toBe("\\*\\*")
  })

  test("renders a part that uses another part for the same channel", () => {
    const status = definePart<[name: string]>({
      mattermost: name => msg` to ${title(name)}`,
      email: name => msg` to ${title(name)}`,
      sms: () => "",
    })
    const message = msg`Moved${status("Review")}.`

    expect(render.mattermost(message)).toBe("Moved to **Review**.")
    expect(render.email(message)).toBe("Moved to “Review”.")
    expect(render.sms(message)).toBe("Moved.")
  })

  test("renders a part in the argument of another part for the same channel", () => {
    const message = msg`Opened.${comment(msg`See ${title("Crash on exit")}`)}`

    expect(render.mattermost(message)).toBe("Opened.\n> Comment: See **Crash on exit**")
    expect(render.email(message)).toBe("Opened. Comment: “See “Crash on exit””")
  })

  test("joins only the parts that are not empty for the channel", () => {
    const message = joinMessages(["Opened", comment("Urgent"), "Bye"], ";")

    expect(render.email(message)).toBe("Opened; Comment: “Urgent”;Bye")
    expect(render.sms(message)).toBe("Opened;Bye")
  })
})

describe("render", () => {
  test("renders a message without custom parts", () => {
    expect(render.sms(msg`Hello, ${bold("Alice")}`)).toBe("Hello, Alice")
  })

  test("returns the result of any function that is used as a format", () => {
    const { render } = defineChannels({
      telegram: message => ({ text: plain(message), silent: true }),
    })

    expect(render.telegram(msg`Hello`)).toEqual({ text: "Hello", silent: true })
  })

  test("leaves out an optional channel without a format", () => {
    const formats = { email: plain, sms: undefined } as { email: typeof plain; sms?: typeof plain }

    expect(Object.keys(defineChannels(formats).render)).toEqual(["email"])
  })

  test("applies the overrides of the channel to the result of a part", () => {
    const { definePart, render } = defineChannels({
      email: overrideParts(plain, { link: text => text }),
      sms: plain,
    })
    const issue = definePart<[text: string]>({
      email: text => link(text, "https://x.org"),
      sms: text => link(text, "https://x.org"),
    })

    expect(render.email(issue("Crash on startup"))).toBe("Crash on startup")
    expect(render.sms(issue("Crash on startup"))).toBe("Crash on startup (https://x.org)")
  })
})

test("a format rejects a message with custom parts outside of a channel", () => {
  expect(() => plain(title("Crash on startup") as unknown as Message)).toThrow(TypeError)
})
