import { expect, test } from "bun:test"

import { mattermost } from "./formats/mattermost"
import { plain } from "./formats/plain"
import { joinMessages } from "./join-messages"
import { msg } from "./msg"
import { bold } from "./parts/bold"
import { link } from "./parts/link"
import { quote } from "./parts/quote"

test("joins with a separator, skipping empty parts", () => {
  const parts = ["", bold("Alice"), msg``, bold(""), "Bob", quote(""), link("", "")]

  expect(mattermost(joinMessages(parts, ", "))).toBe("**Alice**, Bob")
})

test("accepts a message as the separator", () => {
  expect(mattermost(joinMessages(["a", "b"], bold(" and ")))).toBe("a **and** b")
})

test("joins without a separator by default", () => {
  expect(plain(joinMessages(["a", "b"]))).toBe("ab")
})

test("keeps parts of whitespace", () => {
  expect(plain(joinMessages(["a", " ", "b"], "-"))).toBe("a- -b")
})
