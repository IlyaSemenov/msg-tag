import { createMessage } from "../message"

import { joinLines } from "./join-lines"

/**
 * A link, which a format can show as text if it cannot make it clickable.
 *
 * The text is one line, and is empty only when the URL is empty too.
 * The URL has no line breaks.
 */
export interface LinkNode {
  type: "link"
  text: string
  url: string
  trustedUrl: boolean
}

/** The options of a link. */
export interface LinkOptions {
  /**
   * Allows any URL that the chat supports, such as one that opens another application.
   *
   * Set it only for URLs that do not come from users: chats and devices can run scripts and commands from some URLs.
   */
  trustedUrl?: boolean | undefined
}

/**
 * Creates a link.
 *
 * The text is shown on one line; if it is blank, the URL is shown instead.
 * If the URL is blank, only the text is shown.
 * A format that cannot make a clickable link of the URL shows it in parentheses after the text, unless the text already is the URL.
 */
export function link(text: string, url: string, { trustedUrl = false }: LinkOptions = {}) {
  // Formats show the URL as text too, where a line break would end the line, and Telegram fails on a null character.
  const encodedUrl = url.trim().replace(/[^\S ]|\p{Cc}/gu, encodeURIComponent)
  // A line break or a blank text would break the link in Markdown.
  const label = joinLines(text).trim() || encodedUrl
  return createMessage([{ type: "link", text: label, url: encodedUrl, trustedUrl }])
}
