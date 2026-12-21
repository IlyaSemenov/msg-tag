// Checks what the readers of a message see: the applications of Mattermost must show the text, the formatting, and the links of its layout.

import { describe, expect, test } from "bun:test"

import { joinMessages } from "../join-messages"
import type { Message } from "../message"
import { msg } from "../msg"
import { bold } from "../parts/bold"
import { code } from "../parts/code"
import { italic } from "../parts/italic"
import { link } from "../parts/link"
import { quote } from "../parts/quote"

import { mattermost } from "./mattermost"
import { applications, compare } from "./testing"

const messages: Record<string, Message> = {
  "all kinds of formatting": msg`${bold("Alice")} ${italic("moved")} ${link("Crash", "https://x.org/7")} ${code("a")}${quote("b")}`,
  "markup in text": msg`# *a* _b_ ~~c~~ [d](https://x.org) \`e\` <b>f</b> &copy; | g`,
  "markup in every line": msg`1. a\n- b\n> c\n===\n    d\n| e |\n|--|`,
  "markup in a link": link("[a](https://y.org) *b*", "https://x.org/(a)*b*?c=1&copy;=2"),
  "a definition of a reference in a link": link("[Bug]:#5", "https://x.org"),
  "markup in code": code("`a` **b** [c](https://x.org)"),
  "characters that Mattermost replaces": msg`a\u2424# b ${code("c\u2424# d")}`,
  "characters that Mattermost removes": msg`#\uFFFC a\n1.\uFFFC b ${link("c", "https://x.org/1\uFFFC2")} ${code("d\uFFFC")}`,
  "an indent": msg`\u00a0\u00a0\u00a0\u00a0a`,
  "an exclamation mark before a link": msg`a!${link("b", "https://x.org")}`,
  "bold and italic text side by side": msg`${bold("a")}${italic("b")} ${italic(bold("c"))}`,
  "bold text that touches letters": msg`${bold("Done!")}Next ${bold("a")}b c${bold('"d"')}e ${bold("Done!")}a_b _`,
  "italic text that touches letters": msg`a${italic("b")}c d${italic("(e)")}f ❤️${italic("g")} «${italic('"h"')}»`,
  "italic text between letters and other formatting": msg`a${italic("b")}${bold("c")}d${italic("e")}${code("f")} \\${italic("g")}[h]`,
  "an asterisk before other markers": msg`${bold("a*")}${bold(italic("@b"))} c*${bold("d")}`,
  "mentions at the edges of bold text": msg`${bold(msg`${italic("@Alice")}→${italic("@Bob")}`)} ${bold(italic("@Carol"))} ${bold(msg`${italic("A:")}12${italic("B:")}`)} ${bold(italic("www.x.org"))}`,
  "colons next to formatting": msg`:${italic("a")}: ${italic("«b»:")}: »:${code("(")}`,
  "brackets in a URL": msg`(see https://x.org/a_(b)) https://x.org/?a[]=b_`,
  "a URL next to formatting": msg`https://x.org/C++${bold(" a")} https://x.org/💡${bold(" b")}${bold("c")}https://x.org/d`,
  "a URL before a full stop of another script": msg`https://x.org/7。次へ${bold(" a")}`,
  "a backslash in a URL": msg`https://x.org\\@y.org/_a_`,
  "a malformed URL before a link": msg`https://a.org:bad${link("b", "https://x.org")}`,
  "a malformed URL with markup": msg`https://x.org:99999/_a_ https://[::1]:80/_b_ https://https://_c_`,
  "an address without a scheme with markup": msg`x.org/_a_ www.x.org/_b_ 1.a/]`,
  "an address of another application": msg`slack://_a_ mailto:_a_@x.org`,
  "an email address in quotes with formatting": msg`"${link('b"@x.org', "https://x.org")} "${code('c"@x.org')} "${bold("d")}"@x.org "\n${link('"@x.org', "https://x.org")}`,
  "an email address next to formatting": msg`a${bold("b@x.org")} ${bold("a")}@x.org ${italic("a")}@x.org`,
}

describe.each(Object.entries(applications))("the %s application", (_, show) => {
  test.each(Object.entries(messages))("shows %s", (_, message) => {
    const { shown, expected } = compare(message, mattermost(message), show)
    expect(shown).toEqual(expected)
  })

  test("shows random messages", () => {
    for (let seed = 1; seed <= 3000; seed++) {
      const message = createRandomMessage(seed)
      const markdown = mattermost(message)
      const { shown, expected } = compare(message, markdown, show, url => urls.get(url)!)
      expect(shown, `Seed ${seed}: ${JSON.stringify(markdown)}`).toEqual(expected)
    }
  })
})

/** Creates a message of characters and formatting that are likely to conflict. */
function createRandomMessage(seed: number): Message {
  let state = seed
  /** Mulberry32, a small generator of random numbers. */
  function random(): number {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32
  }
  function pick<Item>(items: readonly Item[]): Item {
    return items[Math.floor(random() * items.length)]!
  }
  function createText(): string {
    return Array.from({ length: Math.floor(random() * 7) }, () => pick(textPieces)).join("")
  }
  function createMessage(depth: number): Message {
    return joinMessages(
      Array.from({ length: 1 + Math.floor(random() * 3) }, () => {
        const kinds = depth === 0 ? leafKinds : [...leafKinds, "bold", "italic", "quote"]
        switch (pick(kinds)) {
          case "code":
            return code(createText())
          case "link":
            return link(createText(), pick([...urls.keys()]), { trustedUrl: true })
          case "bold":
            return bold(createMessage(depth - 1))
          case "italic":
            return italic(createMessage(depth - 1))
          case "quote":
            return quote(createMessage(depth - 1))
          default:
            return createText()
        }
      }),
    )
  }
  return createMessage(2)
}

const leafKinds = ["text", "text", "code", "link"]

// prettier-ignore
const textPieces = [
  ..."\\`*_{}[]()#+-.!|~<>&$=;:@\"'/ 1a", "Foo", "@Foo", "мир", "💡", "❤️", "e\u0301", "«", "»", "。", "，",
  " ", " ", "\n", "    ", "\t", "\u00a0", "\u2424", "\ufffc",
  "1.", "2)", "[a]:#", "a_b", "---", "===", "```", "~~~", "&copy;", "&#36;", "<b>", "<!--", "| a |", "|--|", "> ", "# ", "- ",
  "foo:a", "slack://a_", "mailto:a@x.org", "a@x.org", "@x.org", "\"@x.org", "x.org/", "www.x.org", " http://x.org/a_b",
  "_https://x.org/_a/*b*", "https://x.org/C++", "https://a.org:bad", "https://[::1]:80/a",
]

/** URLs, and whether Mattermost must make a link of them when they are trusted. */
const urls = new Map([
  ["https://x.org/", true],
  ["https://x.org/a(b", true],
  ["https://x.org/a)b_c_", true],
  ["https://x.org/?a=1&copy;=2", true],
  ["https://x.org/$a", true],
  ["https://x.org/**a**", true],
  ["https://x.org/a%2Fb%", true],
  ["https://a:b@x.org:80/\u2424\ufffc", true],
  ["/a b", true],
  ["mailto:a@x.org", true],
  ["slack://a", true],
  ["a/b", false],
  ["//[::1]:80", false],
  ["javascript:a", false],
  ["https:x.org", false],
  ["https://x.org:bad/", false],
  ["https://[::1]:80/", false],
  ["https://x.org\\@y.org", false],
])
