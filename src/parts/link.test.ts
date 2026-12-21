import { expect, test } from "bun:test"

import { plain } from "../formats/plain"

import { link } from "./link"

test("shows the text on one line", () => {
  expect(plain(link(" Crash\n  on startup ", "https://x.org"))).toBe(
    "Crash on startup (https://x.org)",
  )
  expect(plain(link("ACME  Corp", ""))).toBe("ACME  Corp")
})

test("shows the URL when the text is blank", () => {
  expect(plain(link(" \n", "https://x.org"))).toBe("https://x.org")
})

test("encodes line breaks in the URL, so that it stays on one line", () => {
  expect(plain(link("a", " https://x.org/b\r\nc d "))).toBe("a (https://x.org/b%0D%0Ac d)")
})

test("shows only the text when the URL is blank", () => {
  expect(plain(link("Crash on startup", " "))).toBe("Crash on startup")
})
