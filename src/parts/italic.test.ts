import { expect, test } from "bun:test"

import { mattermost } from "../formats/mattermost"
import { msg } from "../msg"

import { bold } from "./bold"
import { italic } from "./italic"

test("accepts a message", () => {
  expect(mattermost(italic(msg`by ${bold("Alice")}`))).toBe("_by_ **_Alice_**")
})
