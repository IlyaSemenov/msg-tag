import type { Line, Run } from "../layout"
import { layOut, splitByStyle } from "../layout"
import type { Message } from "../message"

/**
 * Renders a message as Markdown for the `message` field of a Mattermost post.
 *
 * Escapes only the characters that would become markup in their place, so ordinary punctuation stays readable.
 * Links have an `https:`, `http:`, `mailto:`, `tel:`, or `ftp:` URL, a path that starts with `/`, or a trusted URL with any scheme that Mattermost does not block; others are shown as text.
 */
export function mattermost(message: Message): string {
  const blocks = layOut(message, canLink)
  const text = blocks.flatMap(({ lines }) => lines.flat().map(run => run.text)).join("")
  // The name in quotation marks can start on another line.
  const hasQuotedEmail = /"[^"]*"@[\p{L}\d.-]+\.\p{L}{2}/u.test(text)
  return blocks
    .map(({ quoted, lines }, index) => {
      const markdown = lines
        .map(line => {
          const content = renderLine(line, hasQuotedEmail)
          // Mattermost needs the space even in an empty line to start a quote.
          return quoted ? `> ${content}` : content
        })
        .join("\n")
      if (index === 0) {
        return markdown
      }
      // Without a blank line, the text after a quote continues the quote.
      return (blocks[index - 1]!.quoted ? "\n\n" : "\n") + markdown
    })
    .join("")
}

/**
 * Whether to make a clickable link of a URL.
 *
 * Only well-known schemes are allowed for URLs that can come from users, because the clients pass others on to the browser or the device; see contributing/decisions/api/clickable-urls.md.
 */
function canLink(url: string, trusted: boolean): boolean {
  // Browsers take a backslash for a slash, but not after it is encoded, so `https://x.org\@y.org` would lead to another host.
  if (url.includes("\\")) {
    return false
  }
  // The web application shows only the text of such a link; it compares the URL without the punctuation too.
  if (/^(?:javascript|vbscript|data):/i.test(url.replace(/[^\w:]/g, ""))) {
    return false
  }
  // `//x.org` is not a path, but an address without a scheme.
  if (/^\/(?!\/)/.test(url)) {
    return URL.canParse(url, "https://base.invalid")
  }
  // Mattermost takes other relative URLs for hosts, and `https:x.org` for a path: `issues/7` becomes `http://issues/7`.
  // The mobile applications encode the brackets of an IPv6 address, which breaks it.
  const pattern = /^(?:https?|ftp):/i.test(url)
    ? /^[a-z]+:\/\/[^/?#[\]]+(?:[/?#]|$)/i
    : trusted
      ? /^[a-z][a-z\d+.-]*:/i
      : /^(?:mailto|tel):/i
  return pattern.test(url) && URL.canParse(url)
}

/** What the escaping of a run depends on besides its text. */
interface Context {
  /** Whether the line has several dollar signs, which can enclose a LaTeX formula. */
  hasFormula: boolean
  /** Whether the message has an email address with a name in quotation marks, `"a b"@x.org`, which would include the markup in it in the mobile applications. */
  hasQuotedEmail: boolean
  italic: boolean
}

function renderLine(line: Line, hasQuotedEmail: boolean): string {
  const hasFormula = /\$.*\$/s.test(line.map(({ text, url = "" }) => text + url).join(""))
  let index = 0
  // Italic spans are inside bold ones, so each bold span has at most one level of other markers in it.
  const markdown = joinSpans(
    splitByStyle(line, "bold").map(({ styled: bold, runs }) => ({
      style: bold ? "bold" : undefined,
      markdown: joinSpans(
        splitByStyle(runs, "italic").map(({ styled: italic, runs }) => ({
          style: italic ? "italic" : undefined,
          markdown: runs
            .map(run =>
              renderRun(run, line[index - 1], line[++index], {
                hasFormula,
                hasQuotedEmail,
                italic,
              }),
            )
            .join(""),
        })),
      ),
    })),
  )
  // A line of spaces could start a code block.
  return markdown.trim() === "" ? "" : escapeLineStart(markdown)
}

/** Rendered text with the formatting that it needs. */
interface Span {
  style: "bold" | "italic" | undefined
  markdown: string
}

/**
 * Encloses spans in the markers of their formatting and joins them.
 *
 * The parsers recognize a marker by the characters on both sides of it, so a character outside that would prevent it becomes an HTML entity, which starts and ends with punctuation.
 */
function joinSpans(spans: readonly Span[]): string {
  const pieces: string[] = []
  /** The closing marker that the last piece ends with, and the text before it. */
  let closing: { marker: string; content: string } | undefined
  for (const { style, markdown } of spans) {
    const content = markdown.trim()
    if (markdown === "") {
      continue
    }
    if (style === undefined || content === "") {
      pieces.push(closing ? separateFromClosing(markdown, closing) : markdown)
      closing = undefined
      continue
    }
    // The outer spaces stay out of the markers, because `** a **` is not bold.
    const start = markdown.length - markdown.trimStart().length
    const before = markdown.slice(0, start) || (pieces.pop() ?? "")
    const after = markdown.slice(start + content.length)
    const marker = style === "bold" ? "**" : chooseItalicMarker(before, content)
    pieces.push(
      separateFromOpening(before, marker, content),
      marker + protectEdges(content, marker) + marker + after,
    )
    closing = after === "" ? { marker, content } : undefined
  }
  return pieces.join("")
}

/**
 * Chooses the marker of italic text.
 *
 * Underscores are clear next to the asterisks of bold text, but the mobile applications take them for a part of a mention or an emoji: `_@alice_`, `:_a_:`.
 */
function chooseItalicMarker(before: string, content: string): string {
  return [before, content].some(text => /[@~:][\w.+-]*$/.test(text)) ? "*" : "_"
}

/** Changes the text between two markers so that they work. */
function protectEdges(content: string, marker: string): string {
  // Dashes between the markers would make a horizontal rule.
  const safe = /^[-\s]+$/.test(content) ? content.replaceAll("-", "\\-") : content
  if (marker === "**") {
    // The mobile applications would read the asterisks of bold and italic text as one marker: `***@a*, *@b***`.
    // The ones at the end stay together, because an address before them would include the entity.
    return safe.replace(/^\*/, `${ZERO_WIDTH_SPACE}*`)
  }
  // The web application does not start italic text with an asterisk before these characters.
  return marker === "*" ? safe.replace(/^["<]/, toEntity) : safe
}

/** Changes the end of the text before an opening marker if the marker would not work after it. */
function separateFromOpening(before: string, marker: string, content: string): string {
  if (marker !== "_" && before.endsWith("*")) {
    // Even after an escaped asterisk, because the web application looks for the end of bold text without regard to escapes.
    return before + ZERO_WIDTH_SPACE
  }
  if (marker === "_" && before.endsWith("\\\\")) {
    // The web application does not unescape a double backslash before an underscore.
    return `${before.slice(0, -2)}&#92;`
  }
  // Asterisks work next to a letter when there is another letter on their other side.
  return marker === "_" || /^[\p{P}\p{S}]/u.test(content)
    ? before.replace(
        // A backslash before a letter and an underscore between letters are not escaped, but have to be next to the entity.
        /(?:\\(?=[a-z\d])|(?<!\\)_)?[^\s\p{P}\p{S}]$/iu,
        toEntities,
      )
    : before
}

/** Changes the start of the text after a closing marker if the marker would not work before it. */
function separateFromClosing(
  after: string,
  { marker, content }: { marker: string; content: string },
): string {
  if (marker !== "_" && after.startsWith("*")) {
    return ZERO_WIDTH_SPACE + after
  }
  if (marker !== "_") {
    return /[\p{P}\p{S}]$/u.test(content) ? after.replace(/^[^\s\p{P}\p{S}]_?/u, toEntities) : after
  }
  if (after.startsWith("`")) {
    // The backtick of code cannot be an entity.
    return ZERO_WIDTH_SPACE + after
  }
  // The web application ends italic text only before spaces and some of the ASCII punctuation, which does not include a backslash.
  return after.replace(
    /^\\([^a-z\d])|^[^\s!-/:-@[^_{-~]_?/iu,
    (chars: string, escaped: string | undefined) => toEntities(escaped ?? chars),
  )
}

/** Separates markers that would be read together, where no visible character can be changed. */
const ZERO_WIDTH_SPACE = "&#8203;"

function toEntities(text: string): string {
  return Array.from(text, toEntity).join("")
}

function toEntity(char: string): string {
  return `&#${char.codePointAt(0)};`
}

function renderRun(
  { text, code, url }: Run,
  previous: Run | undefined,
  next: Run | undefined,
  context: Context,
): string {
  const touchesPrevious = previous !== undefined && !/\s$/.test(previous.text)
  if (code) {
    // The mobile applications take the text before the code for a part of an email address in it, and a colon with a bracket for an emoticon: ``:`(``.
    const joins =
      touchesPrevious && (text.includes("@") || (previous.text.endsWith(":") && /^-?\(/.test(text)))
    return (joins ? ZERO_WIDTH_SPACE : "") + renderCode(text)
  }
  if (url !== undefined) {
    return renderLink(text, url, context)
  }
  const markdown = renderText(text, context, touchesPrevious, next !== undefined)
  return next?.url === undefined ? markdown : escapeBeforeLink(markdown)
}

/** Encloses code in more backticks than it has in a row, since nothing can be escaped in it. */
function renderCode(code: string): string {
  // The mobile applications remove the character that stands for an object, and entities do not work in code.
  const text = replaceNewlineSymbols(code).replaceAll("\ufffc", "\ufffd")
  if (text.trim() === "") {
    return text
  }
  let longest = 0
  for (const [ticks] of text.matchAll(/`+/g)) {
    longest = Math.max(longest, ticks.length)
  }
  const fence = "`".repeat(longest + 1)
  // The parsers remove the spaces that separate the backticks of the code from the fence.
  const space = /^`|`$/.test(text) ? " " : ""
  return fence + space + text + space + fence
}

function renderLink(text: string, url: string, context: Context): string {
  // At the start of a line, the web application would take `[a]:` in the text for a definition of a reference, and show nothing.
  const label = escapeEmoticon(escapeText(text, context)).replaceAll("]:", "]&#58;")
  const encodedUrl = encodeUrl(url)
  // Mattermost ends italic text at an underscore even inside a URL.
  return `[${label}](${context.italic ? encodedUrl.replaceAll("_", "%5F") : encodedUrl})`
}

/**
 * Finds the characters that make Mattermost take a part of a word for an address: `https:`, `slack:`, `www.`, `x.org/`.
 *
 * The at sign of an email address matters only next to formatting; see `renderText`.
 */
const addressSigns =
  /(?<=[a-z\d+.-]):(?=[/\p{L}\d%+])|(?<=www\d{0,3})\.|(?<=[\p{L}\d.-])\.(?=\p{L}{2,4}\/)|@(?=[\p{L}\d.-]+\.\p{L}{2})/giu

/**
 * Renders text, keeping the URLs in it clickable.
 *
 * Mattermost makes links of addresses in text by itself, but takes everything up to a space for a part of the address, including backslashes, bold markers, and links.
 * So a web address with markup in its word or next to it becomes an explicit link, and another address is kept from becoming a link.
 */
function renderText(
  text: string,
  context: Context,
  touchesPrevious: boolean,
  hasNext: boolean,
): string {
  let markdown = ""
  // The end of the text that `markdown` has.
  let end = 0
  // The end of the last URL that cannot be a link, so that the URLs in it are not scanned again, which would take quadratic time.
  let rejectedEnd = 0
  for (const { 0: word, index: wordStart } of text.matchAll(/\S+/g)) {
    const isFirst = wordStart === 0 && touchesPrevious
    // Computed once for all addresses of the word, so that a long word does not take quadratic time.
    let touchesMarkup: boolean | undefined
    for (const { 0: sign, index } of word.matchAll(addressSigns)) {
      const position = wordStart + index
      if (position < end) {
        // Inside the previous URL, as in `https://x.org/?url=https://y.org`.
        continue
      }
      touchesMarkup ??=
        isFirst ||
        (hasNext && wordStart + word.length === text.length) ||
        escapeText(word, context) !== word
      if (!touchesMarkup) {
        break
      }
      if (sign === "@" && !isFirst) {
        // The mobile applications take bold markers only for the start of an email address: `a**b@x.org`.
        continue
      }
      if (sign === ":" && position >= rejectedEnd && text.startsWith("//", position + 1)) {
        const [scheme] = /(?<![a-z\d])https?$|$/i.exec(
          text.slice(Math.max(end, position - 6), position),
        )!
        const start = position - scheme.length
        const urlEnd = scheme === "" ? start : findUrlEnd(text, start)
        const url = text.slice(start, urlEnd)
        if (canLink(url, false)) {
          markdown +=
            escapeBeforeLink(escapeText(text.slice(end, start), context)) +
            renderLink(url, url, context)
          end = urlEnd
          continue
        }
        rejectedEnd = urlEnd
      }
      markdown += escapeText(text.slice(end, position), context) + toEntity(sign)
      end = position + 1
    }
  }
  return markdown + escapeText(text.slice(end), context)
}

/**
 * Finds the end of a URL that starts at `start` in text.
 *
 * Punctuation at the end belongs to the text around the URL, and so does a closing bracket without an opening one in the URL: `(see https://x.org/Foo_(bar))`.
 */
function findUrlEnd(text: string, start: number): number {
  const closers: string[] = []
  let end = start
  // Iterates over code points, because half of a character outside of the Basic Multilingual Plane has no category.
  for (let index = start; index < text.length;) {
    const char = String.fromCodePoint(text.codePointAt(index)!)
    index += char.length
    // Mattermost ends an address before the punctuation of Chinese and Japanese too.
    if (
      /[\s<>«»"`\\\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff5e\u3001\u3002\u300c-\u3011]/.test(
        char,
      )
    ) {
      break
    }
    if (char === "(" || char === "[") {
      closers.push(char === "(" ? ")" : "]")
    } else if (char === ")" || char === "]") {
      if (closers.pop() !== char) {
        break
      }
      end = index
    } else if (/[^\p{P}|]|[/_*#&%@-]/u.test(char)) {
      end = index
    }
  }
  return end
}

/**
 * Replaces the symbol for a newline, `\u2424`, which Mattermost turns into a line break even in code, with the similar symbol for a line feed.
 */
function replaceNewlineSymbols(text: string): string {
  return text.replaceAll("\u2424", "\u240a")
}

/** Escapes a final exclamation mark, which would make an image of the link after it, and a colon, which would make an emoticon of its bracket. */
function escapeBeforeLink(markdown: string): string {
  return escapeEmoticon(markdown.replace(/!$/, "\\!"))
}

/** Escapes a final colon, because the mobile applications read `:[` and `:]` as emoticons. */
function escapeEmoticon(markdown: string): string {
  return markdown.replace(/:(?=-?$)/, "&#58;")
}

/** Escapes the characters that are markup anywhere in a line. */
function escapeText(text: string, { hasFormula, hasQuotedEmail, italic }: Context): string {
  // Other characters stay as they are to keep the output readable; see contributing/decisions/formats/contextual-escaping.md.
  const markdown = replaceNewlineSymbols(text)
    // Mattermost does not unescape a double backslash before a letter or a digit, where a single one is literal anyway.
    .replace(/\\(?![A-Za-z0-9])/g, "\\\\")
    .replace(/[`*[\]|]/g, "\\$&")
    // An underscore between Latin letters or digits, as in `snake_case`, is literal.
    .replace(/(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, "\\_")
    // The mobile applications take the marker after a tilde for the name of a channel.
    .replace(/(?<=~)~|~(?=~|$)/g, "\\~")
    // HTML entities and tags have no backslash escape.
    .replace(/&(?=#?\w+;)/g, "&amp;")
    .replace(/<(?=\S|$)/g, "&lt;")
    // The mobile applications remove this character before they parse the text.
    .replaceAll("\ufffc", "&#65532;")
    .replaceAll('"', hasQuotedEmail ? "&#34;" : '"')
    // Mattermost has no backslash escape for a dollar sign either.
    .replaceAll("$", hasFormula ? "&#36;" : "$$")
  // Mattermost ends italic text at an asterisk or an underscore even after a backslash.
  return italic ? markdown.replace(/\\?_/g, "&#95;").replaceAll("\\*", "&#42;") : markdown
}

/** Escapes the start of a rendered line where it would begin a heading, a quote, a list, a horizontal rule, or a code block. */
function escapeLineStart(line: string): string {
  return (
    line
      .replace(/^(\s*)(>|#{1,6}(?=\s|$)|[-+](?=\s|$)|-(?=[-=]))/, "$1\\$2")
      .replace(/^(\s*\d+)([.)])(?=\s|$)/, "$1\\$2")
      // A line of equality signs makes a heading of the previous line; Mattermost has no backslash escape for them.
      .replace(/^(\s*)=(?=[-=]*\s*$)/, "$1&#61;")
      // A line such as `:--` or `-:` makes a table of the previous line in the mobile applications.
      .replace(/(?<=^\s*)(?::(?=-+:?\s*$)|-(?=-*:\s*$))/, toEntity)
      // Four spaces or a tab start a code block, and Mattermost takes no-break spaces for ordinary ones.
      .replace(/^(?:[ \u00a0]{4}|[ \u00a0]{0,3}\t)/, indent => `&nbsp;${indent.slice(1)}`)
  )
}

/** Percent-encodes the characters that would end the URL of a Markdown link or start other markup inside it. */
function encodeUrl(url: string): string {
  return (
    url
      .replace(/[\s\u2424\ufffc<>\\`]/g, encodeURIComponent)
      // `encodeURIComponent` leaves these characters as they are.
      .replace(/[()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
      .replace(/&(?=#?\w+;)/g, "&amp;")
  )
}
