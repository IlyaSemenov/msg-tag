import { expect, test } from "bun:test"

import { mattermost } from "./formats/mattermost"
import type { MessageContent } from "./message"
import { msg } from "./msg"
import { bold } from "./parts/bold"

test("composes text and messages", () => {
  const actor = msg`${bold("Alice")} (admin)`

  expect(mattermost(msg`${actor} opened ${"a new"} issue.`)).toBe(
    "**Alice** (admin) opened a new issue.",
  )
})

test("treats all strings as literal text", () => {
  expect(mattermost(msg`**Done**`)).toBe("\\*\\*Done\\*\\*")
  expect(mattermost(msg`${"**Done**"}`)).toBe("\\*\\*Done\\*\\*")
})

test("rejects values that are neither strings nor messages", () => {
  expect(() => msg`${undefined as unknown as MessageContent}`).toThrow(
    new TypeError("Expected a string or a message, got undefined"),
  )
})
