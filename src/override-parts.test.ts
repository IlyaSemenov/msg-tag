import { expect, test } from "bun:test"

import { mattermost } from "./formats/mattermost"
import { plain } from "./formats/plain"
import { msg } from "./msg"
import { overrideParts } from "./override-parts"
import { bold } from "./parts/bold"
import { code } from "./parts/code"
import { italic } from "./parts/italic"
import { link } from "./parts/link"
import { quote } from "./parts/quote"

const settings = link("settings", "https://x.org/settings")

test("replaces a part in the format", () => {
  const email = overrideParts(plain, { link: text => text })

  expect(email(msg`Open ${bold(settings)}.`)).toBe("Open settings.")
})

test("passes the content with inner parts already replaced", () => {
  const email = overrideParts(plain, {
    bold: content => msg`*${content}*`,
    italic: content => msg`/${content}/`,
    code: text => `'${text}'`,
    link: text => `<${text}>`,
    quote: content => msg` “${content}”`,
  })

  expect(email(msg`Opened.${quote(msg`See ${bold(settings)}`)}`)).toBe("Opened. “See *<settings>*”")
  expect(email(italic(msg`Run ${code("a")}`))).toBe("/Run 'a'/")
})

test("renders the result with the original format, which escapes it", () => {
  const chat = overrideParts(mattermost, { bold: content => msg`*${content}*` })

  expect(chat(bold("Done"))).toBe("\\*Done\\*")
})

test("does not override the result again", () => {
  const chat = overrideParts(mattermost, {
    link: (text, url, options) => link(text, `${url}?from=chat`, options),
  })

  expect(chat(settings)).toBe("[settings](https://x.org/settings?from=chat)")
})

test("receives a URL that the format would show as text", () => {
  const chat = overrideParts(mattermost, {
    link: (text, url) => (url.startsWith("slack:") ? link(text, url, { trustedUrl: true }) : text),
  })

  expect(chat(link("chat", "slack://channel"))).toBe("[chat](slack://channel)")
  expect(chat(settings)).toBe("settings")
})

test("passes a copy of the options of the link", () => {
  const chat = overrideParts(mattermost, {
    link: (text, url, options) => link(text, url, options),
  })
  const trusting = overrideParts(plain, {
    link: (text, _, options) => {
      options.trustedUrl = true
      return text
    },
  })
  const chatLink = link("chat", "slack://channel")
  trusting(chatLink)

  expect(chat(chatLink)).toBe("chat (slack://channel)")
  expect(chat(link("chat", "slack://channel", { trustedUrl: true }))).toBe(
    "[chat](slack://channel)",
  )
})

test("does not call an override for an empty part", () => {
  const email = overrideParts(plain, {
    bold: content => msg`“${content}”`,
    link: text => `“${text}”`,
  })

  expect(email(msg`a${bold("")}${link("", "")}b`)).toBe("ab")
})
