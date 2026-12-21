import type { MessageContent } from "./message"
import { createMessage, getNodes } from "./message"

/**
 * Composes a message from a template literal.
 *
 * All strings are literal text, both the template and the interpolated values: only parts, such as `bold(name)`, add formatting.
 *
 * @example
 * msg`${bold(name)} opened a new issue ${link(title, url)}.`
 */
export function msg<Channel>(strings: TemplateStringsArray, ...values: MessageContent<Channel>[]) {
  return createMessage<Channel>(
    strings.flatMap((text, index) => [
      ...getNodes(text),
      ...(index < values.length ? getNodes(values[index]!) : []),
    ]),
  )
}
