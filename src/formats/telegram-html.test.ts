import { expect, test } from "bun:test"

import { msg } from "../msg"
import { bold } from "../parts/bold"
import { code } from "../parts/code"
import { italic } from "../parts/italic"
import { link } from "../parts/link"
import { quote } from "../parts/quote"

import { telegramHtml } from "./telegram-html"

test("renders bold text and links", () => {
  expect(
    telegramHtml(msg`${bold(msg`Alice opened ${link("Crash on startup", "https://x.org")}`)}.`),
  ).toBe('<b>Alice opened <a href="https://x.org">Crash on startup</a></b>.')
})

test("nests bold and italic text, and keeps code out of them", () => {
  expect(telegramHtml(bold(msg`a ${italic(msg`b ${code("<c>")}`)}`))).toBe(
    "<b>a <i>b </i></b><code>&lt;c&gt;</code>",
  )
})

test("escapes HTML", () => {
  expect(telegramHtml(msg`<a> & ${link('"b"', 'https://x.org/?a=1&b="')}`)).toBe(
    '&lt;a&gt; &amp; <a href="https://x.org/?a=1&amp;b=&quot;">&quot;b&quot;</a>',
  )
})

test("puts a quote on lines of its own", () => {
  expect(telegramHtml(msg`Opened.${quote("Urgent.\nSee below.")}Bye.`)).toBe(
    "Opened.\n<blockquote>Urgent.\nSee below.</blockquote>\nBye.",
  )
})

test("allows links that mention a user", () => {
  expect(telegramHtml(link("Alice", "tg://user?id=1"))).toBe('<a href="tg://user?id=1">Alice</a>')
})

test.each([
  "ton://transfer/a?amount=1",
  "https://alice@x.org/a",
  "https://alice:secret@x.org:80/a",
  "https://alice@[::1]/",
])("makes a link of %j only when it is trusted", url => {
  expect(telegramHtml(link("t", url, { trustedUrl: true }))).toBe(`<a href="${url}">t</a>`)
  expect(telegramHtml(link("t", url))).toBe(`t (${url})`)
})

test("does not make a link without a URL, whose text Telegram would take for the URL", () => {
  expect(telegramHtml(link("tg://user?id=1", ""))).toBe("tg://user?id=1")
})

test.each([
  "https://x.org",
  "http://1.2.3.4:80/a{b}",
  "https://[::1]/",
  "https://пример.рф",
  "tg://resolve?domain=a",
])("makes a link of %j", url => {
  expect(telegramHtml(link("t", url))).toBe(`<a href="${url}">t</a>`)
})

test.each([
  "/issues/7",
  "http://localhost",
  "https://127",
  "https:///x.org",
  "https://x.org:",
  "https://.",
  "https://x.org\\@y.org",
  "https://x.org:0",
  "https://alice@x.org:0",
  "https://alice@localhost",
  "https://%zz@x.org",
  "https://a{b}.org",
  "ton://a.b",
  "tonsite://.",
  "mailto:a@x.org",
  "slack://channel",
  "tg:user",
])("shows %j as text, because Telegram would drop or change the link", url => {
  expect(telegramHtml(link("t", url, { trustedUrl: true }))).toBe(`t (${url})`)
})

test("encodes a null character in a URL, on which Telegram fails", () => {
  expect(telegramHtml(link("t", "https://x.org/\0"))).toBe('<a href="https://x.org/%00">t</a>')
  expect(telegramHtml(link("tg://user?id=1", "\0"))).toBe("tg://user?id=1 (%00)")
})
