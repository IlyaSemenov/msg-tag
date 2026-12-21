import { mapNodes } from "./map-nodes"
import type { Message, MessageContent } from "./message"
import { createMessage, getNodes, isEmpty } from "./message"
import type { LinkOptions } from "./parts/link"

/** The built-in parts to replace in a format; each function returns text or a message to render instead of the part. */
export interface PartOverrides {
  bold?: ((content: Message) => MessageContent) | undefined
  italic?: ((content: Message) => MessageContent) | undefined
  code?: ((text: string) => MessageContent) | undefined
  /** To keep the options that the link was created with, pass `options` on to `link()`. */
  link?: ((text: string, url: string, options: LinkOptions) => MessageContent) | undefined
  quote?: ((content: Message) => MessageContent) | undefined
}

/**
 * Creates a format that renders built-in parts in another way.
 *
 * The original format renders and escapes the results, and they are not overridden again: an override of `link` can return `link()`.
 *
 * @example
 * const email = overrideParts(plain, { link: text => text })
 */
export function overrideParts<Result>(
  format: (message: Message) => Result,
  overrides: PartOverrides,
): (message: Message) => Result {
  return message =>
    format(
      createMessage(
        mapNodes(getNodes(message), node => {
          switch (node.type) {
            // An override must not add text, such as quotation marks, around a part that is not shown.
            case "link":
              return overrides.link && !isEmpty([node])
                ? getNodes(overrides.link(node.text, node.url, { trustedUrl: node.trustedUrl }))
                : [node]
            case "code":
              return overrides.code && !isEmpty([node])
                ? getNodes(overrides.code(node.text))
                : [node]
            case "bold":
            case "italic":
            case "quote": {
              const override = overrides[node.type]
              return override && !isEmpty(node.content)
                ? getNodes(override(createMessage(node.content)))
                : [node]
            }
            default:
              return [node]
          }
        }),
      ),
    )
}
