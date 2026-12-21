import { expect, test } from "bun:test"

import { msg } from "../msg"
import { bold } from "../parts/bold"
import { code } from "../parts/code"
import { italic } from "../parts/italic"
import { link } from "../parts/link"
import { quote } from "../parts/quote"

import { plain } from "./plain"

test("drops the formatting of bold text, italic text, and code", () => {
  expect(plain(msg`${bold("Alice")} *opened* it`)).toBe("Alice *opened* it")
  expect(plain(msg`Run ${code("npm install")} ${italic("now")}`)).toBe("Run npm install now")
})

test("shows the URL of a link after the text", () => {
  expect(plain(msg`Open ${link("settings", "https://x.org/s")}.`)).toBe(
    "Open settings (https://x.org/s).",
  )
})

test("marks every line of a quote", () => {
  expect(plain(msg`Opened.${quote("Urgent.\n\nSee below.")}Bye.`)).toBe(
    "Opened.\n> Urgent.\n>\n> See below.\nBye.",
  )
})
