import type { MessageContent } from "./message"
import { createMessage, getNodes } from "./message"

/** Joins text and messages with a separator, skipping the empty ones. */
export function joinMessages<Channel>(
  parts: readonly MessageContent<Channel>[],
  separator: MessageContent<Channel> = "",
) {
  return createMessage<Channel>([
    {
      type: "join",
      parts: parts.map(part => getNodes(part)),
      separator: getNodes(separator),
    },
  ])
}
