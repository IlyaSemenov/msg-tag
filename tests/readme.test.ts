// Runs the examples of README.md in its order: change them together.

import { expect, test } from "bun:test"

import {
  bold,
  code,
  defineChannels,
  italic,
  joinMessages,
  link,
  mattermost,
  msg,
  overrideParts,
  plain,
  quote,
  telegramHtml,
} from "msg-tag"

const status = bold("Done")
const issue = link("Crash on startup", "https://example.org/issues/7")
const moved = msg`${bold("Alice")} moved ${issue} to ${status}.`

test("introduction", () => {
  const message = msg`${bold("Alice")} opened a new issue ${link("[Safari] Blank login page", "https://example.org/issues/42")}.`

  expect(mattermost(message)).toBe(
    "**Alice** opened a new issue [\\[Safari\\] Blank login page](https://example.org/issues/42).",
  )
  expect(telegramHtml(message)).toBe(
    '<b>Alice</b> opened a new issue <a href="https://example.org/issues/42">[Safari] Blank login page</a>.',
  )
  expect(plain(message)).toBe(
    "Alice opened a new issue [Safari] Blank login page (https://example.org/issues/42).",
  )
})

test("Format text: bold and italic text", () => {
  const note = italic("edited")

  expect(mattermost(status)).toBe("**Done**")
  expect(telegramHtml(status)).toBe("<b>Done</b>")
  expect(plain(status)).toBe("Done")
  expect(mattermost(note)).toBe("_edited_")
  expect(telegramHtml(note)).toBe("<i>edited</i>")
  expect(plain(note)).toBe("edited")
})

test("Format text: code", () => {
  const command = code("npm install")

  expect(mattermost(command)).toBe("`npm install`")
  expect(telegramHtml(command)).toBe("<code>npm install</code>")
  expect(plain(command)).toBe("npm install")
})

test("Format text: links", () => {
  expect(mattermost(issue)).toBe("[Crash on startup](https://example.org/issues/7)")
  expect(telegramHtml(issue)).toBe('<a href="https://example.org/issues/7">Crash on startup</a>')
  expect(plain(issue)).toBe("Crash on startup (https://example.org/issues/7)")
})

test("Format text: quotes", () => {
  const comment = quote("Fixed in 1.2.\nPlease update.")

  expect(mattermost(comment)).toBe("> Fixed in 1.2.\n> Please update.")
  expect(telegramHtml(comment)).toBe("<blockquote>Fixed in 1.2.\nPlease update.</blockquote>")
  expect(plain(comment)).toBe("> Fixed in 1.2.\n> Please update.")
})

test("Compose messages", () => {
  function formatActor(actor: { name: string; isBot: boolean }) {
    return actor.isBot ? msg`${actor.name} (bot)` : bold(actor.name)
  }
  const addReason = (reason: string) => msg`${moved}${reason ? quote(reason) : ""}`

  expect(mattermost(moved)).toBe(
    "**Alice** moved [Crash on startup](https://example.org/issues/7) to **Done**.",
  )
  expect(mattermost(msg`${formatActor({ name: "Triage", isBot: true })} moved ${issue}.`)).toBe(
    "Triage (bot) moved [Crash on startup](https://example.org/issues/7).",
  )
  expect(plain(addReason("Fixed in 1.2.\nPlease update."))).toBe(
    "Alice moved Crash on startup (https://example.org/issues/7) to Done.\n> Fixed in 1.2.\n> Please update.",
  )
  expect(plain(addReason(""))).toBe(
    "Alice moved Crash on startup (https://example.org/issues/7) to Done.",
  )
  expect(mattermost(msg`**Done**`)).toBe("\\*\\*Done\\*\\*")
})

test("Join messages", () => {
  const names = joinMessages([bold("Alice"), "", bold("Bob")], ", ")

  expect(mattermost(msg`Assigned to ${names}.`)).toBe("Assigned to **Alice**, **Bob**.")
})

test("Change how formatting looks", () => {
  const email = overrideParts(plain, { link: text => text })
  const chat = overrideParts(mattermost, {
    link: (text, url, options) => link(text, `${url}?source=chat`, options),
  })

  expect(email(moved)).toBe("Alice moved Crash on startup to Done.")
  expect(chat(issue)).toBe("[Crash on startup](https://example.org/issues/7?source=chat)")
})

test("Show a part differently in each channel", () => {
  const { definePart, render } = defineChannels({ mattermost, email: plain, sms: plain })
  const title = definePart<[text: string, url: string]>({
    mattermost: (text, url) => link(text, url),
    email: text => `“${text}”`,
    sms: text => `"${text}"`,
  })
  const comment = definePart<[author: string, text: string]>({
    mattermost: (author, text) => quote(msg`${bold(author)}: ${text}`),
    email: (author, text) => ` ${author} commented: “${text}”.`,
    sms: () => "",
  })
  const message = msg`Alice opened a new issue ${title("Crash on startup", "https://example.org/issues/7")}.`

  expect(render.mattermost(message)).toBe(
    "Alice opened a new issue [Crash on startup](https://example.org/issues/7).",
  )
  expect(render.email(message)).toBe("Alice opened a new issue “Crash on startup”.")
  expect(render.sms(message)).toBe('Alice opened a new issue "Crash on startup".')

  const commented = msg`${message}${comment("Bob", "Me too")}`

  expect(render.mattermost(commented)).toBe(
    "Alice opened a new issue [Crash on startup](https://example.org/issues/7).\n> **Bob**: Me too",
  )
  expect(render.email(commented)).toBe(
    "Alice opened a new issue “Crash on startup”. Bob commented: “Me too”.",
  )
  expect(render.sms(commented)).toBe('Alice opened a new issue "Crash on startup".')
})

test("Show a part differently in each channel: a format of the application", () => {
  const { render } = defineChannels({
    telegram: message => ({ text: telegramHtml(message), parse_mode: "HTML" as const }),
  })
  const request: { text: string; parse_mode: "HTML" } = render.telegram(bold("Done"))

  expect(request).toEqual({ text: "<b>Done</b>", parse_mode: "HTML" })
})

test("Link to other applications", () => {
  const url = "slack://channel?id=C1"

  expect(mattermost(link("Open the channel", url, { trustedUrl: true }))).toBe(
    "[Open the channel](slack://channel?id=C1)",
  )
  expect(mattermost(link("Open the channel", url))).toBe("Open the channel (slack://channel?id=C1)")
})
