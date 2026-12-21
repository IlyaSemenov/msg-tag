import type { Line, Run } from "../layout"
import { layOut, splitByStyle } from "../layout"
import type { Message } from "../message"

/**
 * Renders a message as HTML for the Telegram Bot API, to send with `parse_mode: "HTML"`.
 *
 * Links have an `https:` or `http:` URL with a domain or an IP address, a `tg://` URL, or a trusted `ton://` or `tonsite://` URL; a user name in an `https:` or `http:` URL has to be trusted too.
 * Telegram does not support most other URLs, which are shown as text.
 */
export function telegramHtml(message: Message): string {
  return layOut(message, canLink)
    .map(({ quoted, lines }) => {
      const html = lines.map(renderLine).join("\n")
      return quoted ? `<blockquote>${html}</blockquote>` : html
    })
    .join("\n")
}

function renderLine(line: Line): string {
  return splitByStyle(line, "bold")
    .map(({ styled: bold, runs }) => {
      const html = splitByStyle(runs, "italic")
        .map(({ styled: italic, runs }) => {
          const html = runs.map(renderRun).join("")
          return italic ? `<i>${html}</i>` : html
        })
        .join("")
      return bold ? `<b>${html}</b>` : html
    })
    .join("")
}

function renderRun({ text, code, url }: Run): string {
  if (url === undefined) {
    return code ? `<code>${escapeHtml(text)}</code>` : escapeHtml(text)
  }
  return `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>`
}

/**
 * Whether Telegram makes a clickable link of a URL.
 *
 * It silently drops the other links or changes their URLs, such as `mailto:a@x.org` to `http://mailto:a@x.org`.
 */
function canLink(url: string, trusted: boolean): boolean {
  if (/^tg:/i.test(url)) {
    return /^tg:\/\/[\w-]+(?:[/?#]|$)/i.test(url)
  }
  if (trusted && /^ton(?:site)?:/i.test(url)) {
    return /^(?:ton:\/\/[\w-]+|tonsite:\/\/[\w-][\w.-]*)(?:[/?#]|$)/i.test(url)
  }
  // The raw URL is checked, because Telegram does not fix it as `URL` does: `https://127` is not `https://0.0.0.127` for it, and `https://a{b}.org` is invalid.
  const authority =
    /^https?:\/\/(?<user>(?:[\w.!$,~*'();&+=:-]|%[\da-f]{2}|[^\0-\x7f])+@)?(?<host>(?:[\w.!$,~*'();&+=-]|%[\da-f]{2}|[^\0-\x7f])+|\[[\da-f:.]+\])(?::(?<port>\d+))?(?=[/?#]|$)/i.exec(
      url,
    )?.groups
  // A name before the host can pass for the host: `https://x.org@y.org`.
  if (!authority || (authority.user && !trusted) || !URL.canParse(url)) {
    return false
  }
  const { host, port } = authority
  return /^\[|[^.]\.[^.]/.test(host!) && Number(port ?? 443) !== 0
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}
