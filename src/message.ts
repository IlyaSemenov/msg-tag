import type { BoldNode } from "./parts/bold"
import type { CodeNode } from "./parts/code"
import type { ItalicNode } from "./parts/italic"
import type { LinkNode } from "./parts/link"
import type { QuoteNode } from "./parts/quote"

declare const channels: unique symbol

/**
 * A formatted message that is ready to be rendered.
 *
 * `Channel` names the channels that the message can be rendered for: a message with parts created by `definePart` supports the channels of these parts, and any other message supports every channel.
 */
export interface Message<in Channel = unknown> {
  /** Exists only in types: a message of several channels is assignable to a message of one of them, but not the other way around. */
  readonly [channels]: (channel: Channel) => void
}

/** What can be put into a message: literal text or another message. */
export type MessageContent<Channel = unknown> = string | Message<Channel>

/** A part of a message that every format can render. */
export type BuiltInNode =
  | { type: "text"; text: string }
  | BoldNode
  | ItalicNode
  | CodeNode
  | LinkNode
  | QuoteNode
  // Kept until rendering, because a part can turn out empty only for some of the channels.
  | { type: "join"; parts: readonly (readonly Node[])[]; separator: readonly Node[] }

/** A part created by `definePart`, which `resolve` replaces for a channel. */
export interface CustomNode {
  type: "custom"
  resolve: (channel: string) => readonly Node[]
}

/** A part of a message. */
export type Node = BuiltInNode | CustomNode

/** The implementation of `Message`, whose interface hides the nodes from users. */
class ComposedMessage {
  constructor(readonly nodes: readonly Node[]) {}
}

/** Creates a message; nodes do not tell their channels, so a caller with parts of an application passes `Channel`. */
export function createMessage<Channel = unknown>(nodes: readonly Node[]): Message<Channel> {
  return new ComposedMessage(nodes) as unknown as Message<Channel>
}

/**
 * Returns the nodes of a message or of literal text.
 *
 * Throws a `TypeError` for other values, such as `undefined` from untyped code or a copy of a message, rather than print them as `undefined` or `[object Object]`.
 */
export function getNodes(content: MessageContent<never>): readonly Node[] {
  if (typeof content === "string") {
    return content === "" ? [] : [{ type: "text", text: content }]
  }
  if ((content as unknown) instanceof ComposedMessage) {
    return (content as unknown as ComposedMessage).nodes
  }
  throw new TypeError(`Expected a string or a message, got ${String(content)}`)
}

/** Whether the nodes render as nothing in every format. */
export function isEmpty(nodes: readonly Node[]): boolean {
  return nodes.every(node => {
    switch (node.type) {
      case "text":
      case "code":
      case "link":
        return node.text === ""
      case "bold":
      case "italic":
      case "quote":
        return isEmpty(node.content)
      case "join":
        return node.parts.every(isEmpty)
      case "custom":
        return false
    }
  })
}
