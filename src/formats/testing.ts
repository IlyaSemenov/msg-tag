import { Parser } from "@mattermost/commonmark"
import marked from "mattermost-marked"

import { layOut } from "../layout"
import type { Message } from "../message"

/** Text that looks the same, such as `["strong link:https://x.org", "Crash"]`. */
export type Span = [style: string, text: string]

/** What a reader sees: lines that are not blank. */
export type Shown = Span[][]

interface Link {
  url: string
  text: string
}

interface Character {
  char: string
  /** The names of the formatting, which are the HTML tags where they exist. */
  marks: string[]
  link: Link | undefined
}

/** Collects the characters of a message as its reader sees them. */
class Page {
  readonly lines: Character[][] = [[]]

  /** Adds text, in which a line break starts a line. */
  add(text: string, marks: readonly string[], link?: Link) {
    // The web application removes the spaces at the edges of code.
    for (const char of marks.includes("code") ? text.trim() || text : text) {
      if (char === "\u200b") {
        // Has no width; `mattermost` separates markers with it.
        continue
      }
      if (char === "\n") {
        this.breakLine()
      } else {
        this.lines.at(-1)!.push({ char, marks: [...marks], link })
      }
    }
    if (link) {
      link.text += text
    }
  }

  breakLine() {
    this.lines.push([])
  }
}

/** The applications of Mattermost, which parse Markdown each in its own way. */
export const applications = { web: showInWeb, mobile: showInMobile }

/** Parses Markdown as the web and desktop applications do. */
function showInWeb(markdown: string): Page {
  const renderer = new marked.Renderer()
  // Unlike the default renderer, the one of the application keeps the links whose percent encoding is malformed.
  renderer.link = (href, _, text) =>
    isUrlSafe(decodeHtml(href)) ? `<a href="${href}">${text}</a>` : text
  // The options and the default URL schemes of the application.
  const html = marked(markdown, {
    renderer,
    sanitize: true,
    gfm: true,
    tables: true,
    mangle: false,
    urlFilter: url =>
      !/^!?[a-z\d+.-]+:/i.test(url) || /^(?:https?|ftp|mailto|tel|mattermost):/i.test(url),
  })
  const page = new Page()
  const marks: string[] = []
  let link: Link | undefined
  for (const token of html.match(/<[^>]*>|[^<]+/g) ?? []) {
    const [, closing, tag] = /^<(\/?)(\w+)/.exec(token) ?? []
    if (tag === undefined) {
      page.add(decodeHtml(token), marks, link)
    } else if (tag === "a") {
      link = closing ? undefined : { url: decodeHtml(/href="([^"]*)"/.exec(token)![1]!), text: "" }
    } else if (tag === "br" || tag === "p") {
      page.breakLine()
    } else if (tag === "hr" || tag === "img") {
      page.add(token, [tag])
    } else if (closing) {
      marks.splice(marks.lastIndexOf(tag), 1)
    } else {
      marks.push(tag)
    }
  }
  return page
}

/** Repeats `isUrlSafe` of the web application, which shows only the text of a link with another URL. */
function isUrlSafe(url: string): boolean {
  let decoded = url
  try {
    decoded = decodeURIComponent(url)
  } catch {
    // The application decodes a malformed URL in another way, which does not matter for the tests.
  }
  return !/^(?:javascript|vbscript|data):/i.test(decoded.replace(/[^\w:]/g, ""))
}

/** Parses Markdown as the mobile applications do. */
function showInMobile(markdown: string): Page {
  const names: Record<string, string> = { emph: "em", block_quote: "blockquote" }
  // The application removes this character before it parses the text.
  const walker = new Parser().parse(markdown.replaceAll("\ufffc", "")).walker()
  const page = new Page()
  const marks: string[] = []
  let link: Link | undefined
  for (let event = walker.next(); event; event = walker.next()) {
    const { node, entering } = event
    switch (node.type) {
      case "document":
        break
      case "paragraph":
      case "softbreak":
      case "linebreak":
        page.breakLine()
        break
      case "text":
        page.add(node.literal!, marks, link)
        break
      case "emoji":
        // An emoticon keeps the entity that it is written with, as in `&lt;3`.
        page.add(decodeHtml(node.literal!), marks, link)
        break
      case "hashtag":
        page.add(node.firstChild!.literal!, marks, link)
        break
      case "at_mention":
        page.add(`@${node.mentionName}`, marks, link)
        break
      case "channel_link":
        page.add(`~${node.channelName}`, marks, link)
        break
      case "link":
        link = entering ? { url: node.destination!, text: "" } : undefined
        break
      default:
        if (!node.isContainer) {
          page.add(node.literal ?? node.type, [...marks, node.type], link)
        } else if (entering) {
          marks.push(names[node.type] ?? node.type)
        } else {
          marks.pop()
        }
    }
  }
  return page
}

/**
 * Tells what the reader of a message must see, and what the reader of its Markdown sees in an application.
 *
 * `canLink` tells which URLs must be clickable.
 */
export function compare(
  message: Message,
  markdown: string,
  show: (markdown: string) => Page,
  canLink: (url: string, trusted: boolean) => boolean = () => true,
): { expected: Shown; shown: Shown } {
  const page = new Page()
  for (const { quoted, lines } of layOut(message, canLink)) {
    for (const line of lines) {
      for (const { text, bold, italic, code, url } of line) {
        const marks = [
          ...(quoted ? ["blockquote"] : []),
          ...(bold ? ["strong"] : []),
          ...(italic ? ["em"] : []),
          ...(code ? ["code"] : []),
        ]
        // The replacements that `mattermost` makes.
        const replaced = text.replaceAll("\u2424", "\u240a")
        const shownText = code ? replaced.replaceAll("\ufffc", "\ufffd") : replaced
        page.add(shownText, marks, url === undefined ? undefined : { url, text: "" })
      }
      page.breakLine()
    }
  }
  const expected = cleanLines(page)
  const shown = cleanLines(show(markdown)).map((line, lineIndex) =>
    line.map((character, index) =>
      // The applications make links of addresses in text by themselves.
      character.link &&
      isAddress(character.link) &&
      expected[lineIndex]?.[index] &&
      !expected[lineIndex][index].link
        ? { ...character, link: undefined }
        : character,
    ),
  )
  return { expected: expected.map(toSpans), shown: shown.map(toSpans) }
}

/** Collapses the spaces, which applications do too, and drops the blank lines, which Markdown does not keep. */
function cleanLines({ lines }: Page): Character[][] {
  return lines
    .map(line => {
      const kept: Character[] = []
      for (const character of line) {
        if (!/\s/.test(character.char)) {
          kept.push(character)
        } else if (kept.length > 0 && kept.at(-1)!.char !== " ") {
          kept.push({ ...character, char: " " })
        }
      }
      if (kept.at(-1)?.char === " ") {
        kept.pop()
      }
      return kept
    })
    .filter(line => line.length > 0)
}

/** Whether a link shows its own URL. */
function isAddress({ url, text }: Link): boolean {
  const [target, address] = [url, text].map(value =>
    normalizeUrl(value.replaceAll("\\", "%5C")).replaceAll("\u2424", "\u240a"),
  )
  return ["", "http://", "mailto:"].some(prefix => target === prefix + address)
}

function toSpans(line: readonly Character[]): Span[] {
  const spans: Span[] = []
  for (const { char, marks, link } of line) {
    const style = [...new Set(marks), ...(link ? [`link:${normalizeUrl(link.url)}`] : [])]
      .toSorted()
      .join(" ")
    const last = spans.at(-1)
    // A space looks the same with any formatting, and formats move it out of the markers.
    if (last && (last[0] === style || char === " ")) {
      last[1] += char
    } else {
      spans.push([style, char])
    }
  }
  return spans
}

/** Writes a URL in one way, because formats and parsers encode different characters, but keeps the encoding that changes its meaning. */
function normalizeUrl(url: string): string {
  return url
    .replace(/\s|%(?![\da-f]{2})/gi, encodeURIComponent)
    .replace(/(?:%[\da-f]{2})+/gi, encoded => {
      try {
        return decodeURIComponent(encoded).replace(/[\s%/?#\\&=+:@;,$]/g, encodeURIComponent)
      } catch {
        return encoded
      }
    })
}

function decodeHtml(html: string): string {
  return html
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replaceAll("&nbsp;", "\u00a0")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
}
