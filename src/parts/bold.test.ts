import { expect, test } from "bun:test"

import { mattermost } from "../formats/mattermost"
import { msg } from "../msg"

import { bold } from "./bold"
import { link } from "./link"

test("accepts a message", () => {
  expect(mattermost(bold(msg`Review ${link("Crash on startup", "https://x.org")}`))).toBe(
    "**Review [Crash on startup](https://x.org)**",
  )
})
