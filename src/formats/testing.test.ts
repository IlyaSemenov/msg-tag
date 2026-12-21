// The comparison must notice each change that a reader would see.

import { describe, expect, test } from "bun:test"

import type { Message } from "../message"
import { msg } from "../msg"
import { bold } from "../parts/bold"
import { code } from "../parts/code"
import { link } from "../parts/link"
import { quote } from "../parts/quote"

import { applications, compare } from "./testing"

const url = "https://x.org/a/b"

describe.each(Object.entries(applications))("the %s application", (_, show) => {
  function isShown(message: Message, markdown: string): boolean {
    const { expected, shown } = compare(message, markdown, show)
    return Bun.deepEquals(expected, shown)
  }

  test.each<[string, Message, string]>([
    ["text", msg`New York`, "New  York"],
    ["lines", msg`a\nb`, "a\nb"],
    ["formatting", msg`a ${bold(" b")}`, "a **b**"],
    ["quotes", msg`a${quote("b")}`, "a\n> b"],
    ["a link", link("a", `${url}(`), `[a](${url}%28)`],
    [
      "a link with malformed percent encoding",
      link("a", "https://x.org/%"),
      "[a](https://x.org/%)",
    ],
    ["a link that the application makes", msg`a ${url}`, `a ${url}`],
    ["a link that shows its URL", link(url, url), `[${url}](${url})`],
  ])("accepts %s", (_, message, markdown) => {
    expect(isShown(message, markdown)).toBe(true)
  })

  test.each<[string, Message, string]>([
    ["a missing space", msg`New York`, "NewYork"],
    ["a missing line break", msg`a\nb`, "a b"],
    ["a visible backslash", msg`a/`, "a\\/a"],
    ["missing formatting", msg`${bold("a")} b`, "a b"],
    ["formatting of other text", msg`${bold("a")}b`, "**ab**"],
    ["a missing quote", msg`a${quote("b")}`, "a\nb"],
    ["code instead of text", msg`a`, "`a`"],
    ["text instead of code", code("a"), "a"],
    ["another URL", link("a", "https://x.org/a%2Fb"), `[a](${url})`],
    ["a missing link", link("https", "https:"), "https"],
    ["a link instead of text", msg`a`, `[a](${url})`],
    ["a link that includes the text after it", msg`${url}${bold("c")}`, `${url}**c**`],
  ])("notices %s", (_, message, markdown) => {
    expect(isShown(message, markdown)).toBe(false)
  })
})

test("notices a link that the web application drops", () => {
  const { expected, shown } = compare(
    link("a", "javascript:b"),
    "[a](javascript:b)",
    applications.web,
  )

  expect(shown).not.toEqual(expected)
})
