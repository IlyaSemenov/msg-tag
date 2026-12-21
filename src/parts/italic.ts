import type { MessageContent, Node } from "../message"
import { createMessage, getNodes } from "../message"

/** A part with italic text and other formatting in it. */
export interface ItalicNode {
  type: "italic"
  content: readonly Node[]
}

/** Makes text or a message italic. */
export function italic<Channel>(content: MessageContent<Channel>) {
  return createMessage<Channel>([{ type: "italic", content: getNodes(content) }])
}
