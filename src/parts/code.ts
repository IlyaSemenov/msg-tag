import { createMessage } from "../message"

import { joinLines } from "./join-lines"

/** The text has no line breaks. */
export interface CodeNode {
  type: "code"
  text: string
}

/**
 * Shows text as code within a line, such as a command or a file name.
 *
 * Line breaks become spaces.
 */
export function code(text: string) {
  return createMessage([{ type: "code", text: joinLines(text) }])
}
