import type { MessageContent, Node } from "../message"
import { createMessage, getNodes } from "../message"

/** A quote; quotes inside its content become lines of it. */
export interface QuoteNode {
  type: "quote"
  content: readonly Node[]
}

/** Quotes text or a message on lines of its own; empty content produces no quote. */
export function quote<Channel>(content: MessageContent<Channel>) {
  return createMessage<Channel>([{ type: "quote", content: getNodes(content) }])
}
