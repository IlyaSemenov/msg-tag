import { describe, expect, test } from "bun:test"

import { layOut } from "./layout"
import type { MessageContent } from "./message"
import { msg } from "./msg"
import { bold } from "./parts/bold"
import { link } from "./parts/link"
import { quote } from "./parts/quote"

/** Shows the layout as text: `>` marks quoted lines, and `|` separates runs. */
function show(content: MessageContent): string[][] {
  return layOut(msg`${content}`, url => url.startsWith("/")).map(({ quoted, lines }) =>
    lines.map(line => (quoted ? ">" : "") + line.map(({ text }) => text).join("|")),
  )
}

test("merges adjacent text of the same style", () => {
  expect(show(msg`a${"b"}${bold("c")}${bold(bold("d"))}`)).toEqual([["ab|cd"]])
})

test("keeps adjacent links apart", () => {
  expect(show(msg`${link("a", "/a")}${link("b", "/b")}`)).toEqual([["a|b"]])
})

describe("links that the format cannot show", () => {
  test("become text with the URL", () => {
    expect(show(msg`a ${link("b", "c:d")} e`)).toEqual([["a b (c:d) e"]])
  })

  test("do not repeat a URL that is the text", () => {
    expect(show(link("https://x.org", "https://x.org"))).toEqual([["https://x.org"]])
    expect(show(link("a@x.org", "mailto:a@x.org"))).toEqual([["a@x.org"]])
    expect(show(link("+1 23", "tel:+1 23"))).toEqual([["+1 23"]])
  })

  test("without a URL become the text", () => {
    expect(show(link("a", " "))).toEqual([["a"]])
  })
})

test("splits text into lines at any line break", () => {
  expect(show("a\nb\r\nc\rd")).toEqual([["a", "b", "c", "d"]])
})

describe("quotes", () => {
  const quoted = quote("q")

  test("take lines of their own", () => {
    expect(show(msg`a${quoted}b`)).toEqual([["a"], [">q"], ["b"]])
  })

  test("absorb one line break and the spaces at each edge", () => {
    expect(show(msg`a:\n${quoted}\nb`)).toEqual([["a:"], [">q"], ["b"]])
    expect(show(msg`a: ${quoted} b`)).toEqual([["a:"], [">q"], ["b"]])
    expect(show(msg`${quoted}\n${quoted}`)).toEqual([[">q"], [">q"]])
  })

  test("keep an additional line break at an edge", () => {
    expect(show(msg`a\n\n${quoted}`)).toEqual([["a", ""], [">q"]])
  })

  test("contain the lines of inner quotes", () => {
    expect(show(quote(msg`a${quoted}b`))).toEqual([[">a", ">q", ">b"]])
  })

  test("inside bold text stay quotes", () => {
    expect(show(bold(msg`a${quoted}`))).toEqual([["a"], [">q"]])
  })

  test("without content are omitted", () => {
    expect(show(msg`a${quote(bold(""))}b`)).toEqual([["ab"]])
  })
})

test("lays an empty message out as nothing", () => {
  expect(show("")).toEqual([])
})
