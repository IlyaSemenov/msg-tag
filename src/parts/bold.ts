import type { MessageContent, Node } from "../message"
import { createMessage, getNodes } from "../message"

/** A part with bold text and other formatting in it. */
export interface BoldNode {
  type: "bold"
  content: readonly Node[]
}

/** Makes text or a message bold. */
export function bold<Channel>(content: MessageContent<Channel>) {
  return createMessage<Channel>([{ type: "bold", content: getNodes(content) }])
}
