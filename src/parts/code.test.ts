import { expect, test } from "bun:test"

import { plain } from "../formats/plain"

import { code } from "./code"

test("replaces line breaks and the spaces around them with one space", () => {
  expect(plain(code("npm install\n  msg-tag"))).toBe("npm install msg-tag")
  expect(plain(code("npm\u2028install"))).toBe("npm install")
})

test("keeps other spaces", () => {
  expect(plain(code("a  b"))).toBe("a  b")
})
