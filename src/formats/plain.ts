import { layOut } from "../layout"
import type { Message } from "../message"

/**
 * Renders a message as plain text.
 *
 * Bold text, italic text, and code lose their formatting, and `> ` starts every line of a quote.
 * The URL follows the text of a link in parentheses, unless the text already is the URL, or the address of a `mailto:` or `tel:` URL.
 */
export function plain(message: Message): string {
  return layOut(message, () => false)
    .flatMap(({ quoted, lines }) =>
      lines.map(line => {
        const text = line.map(({ text }) => text).join("")
        return quoted ? `> ${text}`.trimEnd() : text
      }),
    )
    .join("\n")
}
