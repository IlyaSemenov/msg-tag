import type { Message, Node } from "./message"
import { getNodes, isEmpty } from "./message"
import type { LinkNode } from "./parts/link"

/** How text looks; code has no other style, because Telegram does not combine them. */
export interface Style {
  bold: boolean
  italic: boolean
  code: boolean
}

/**
 * A text run, as typography calls it: a continuous piece of a line in which all characters have the same style.
 *
 * `Hi, <b>Alice</b>!` has three runs: `Hi, `, `Alice`, and `!`.
 */
export interface Run extends Style {
  text: string
  /** The URL of a clickable link; adjacent links stay separate runs. */
  url?: string
}

/** Runs without empty text; adjacent runs differ in style, or one of them is a link. */
export type Line = Run[]

/** Consecutive lines that are either all quoted or all not. */
export interface Block {
  quoted: boolean
  lines: Line[]
}

/** A piece of a block between the edges of quotes. */
interface Segment {
  /** Identifies the outermost quote that contains the segment, apart from another use of the same message. */
  quote: object | undefined
  lines: Line[]
}

/**
 * Lays a message out into blocks of lines, the model that formats serialize.
 *
 * - Formatting is flat: a run has all styles that surround it, and a quote inside a quote becomes lines of the outer quote.
 * - Adjacent text of the same style is one run, so that formats see it as a whole when they escape it.
 * - A link that `canLink` rejects becomes text with its URL, so that nothing is hidden from the reader.
 * - A quote takes lines of its own: the spaces and then one line break next to its edge are dropped, so it does not matter whether the author has typed the line break.
 */
export function layOut(
  message: Message,
  canLink: (url: string, trusted: boolean) => boolean,
): Block[] {
  const segments: Segment[] = [{ quote: undefined, lines: [[]] }]

  function addText(text: string, style: Style) {
    const [first, ...rest] = text.split(/\r\n?|\n/)
    addRun({ ...style, text: first! })
    for (const line of rest) {
      segments.at(-1)!.lines.push([])
      addRun({ ...style, text: line })
    }
  }

  function addRun(run: Run) {
    const line = segments.at(-1)!.lines.at(-1)!
    const last = line.at(-1)
    if (
      last &&
      last.bold === run.bold &&
      last.italic === run.italic &&
      last.code === run.code &&
      last.url === undefined &&
      run.url === undefined
    ) {
      last.text += run.text
    } else if (run.text !== "") {
      line.push(run)
    }
  }

  function addNodes(nodes: readonly Node[], style: Style, quote: object | undefined) {
    for (const node of nodes) {
      switch (node.type) {
        case "text":
          addText(node.text, style)
          break
        case "bold":
        case "italic":
          addNodes(node.content, { ...style, [node.type]: true }, quote)
          break
        case "code":
          addRun({ text: node.text, bold: false, italic: false, code: true })
          break
        case "link":
          addRun(
            canLink(node.url, node.trustedUrl)
              ? { ...style, text: node.text, url: node.url }
              : { ...style, text: showLinkAsText(node) },
          )
          break
        case "quote":
          if (!isEmpty(node.content)) {
            const outerQuote = quote ?? {}
            segments.push({ quote: outerQuote, lines: [[]] })
            addNodes(node.content, style, outerQuote)
            segments.push({ quote, lines: [[]] })
          }
          break
        case "join":
          node.parts
            .filter(part => !isEmpty(part))
            .forEach((part, index) => {
              if (index > 0) {
                addNodes(node.separator, style, quote)
              }
              addNodes(part, style, quote)
            })
          break
        case "custom":
          throw new TypeError(
            "A message with parts created by definePart must be rendered with the render functions of defineChannels",
          )
      }
    }
  }

  addNodes(getNodes(message), { bold: false, italic: false, code: false }, undefined)
  return toBlocks(segments)
}

function showLinkAsText({ text, url }: LinkNode): string {
  // The text of a link often is its address, such as an email address with a `mailto:` URL.
  return url === "" || url === text || url.replace(/^(?:mailto|tel):/i, "") === text
    ? text
    : `${text} (${url})`
}

/** Trims the segments at the edges of quotes and merges the segments of one quote. */
function toBlocks(segments: Segment[]): Block[] {
  const blocks: (Block & { quote: object | undefined })[] = []
  const filled = segments.filter(({ lines }) => lines.length > 1 || lines[0]!.length > 0)
  filled.forEach(({ quote, lines }, index) => {
    if (index < filled.length - 1) {
      trimLineEnd(lines.at(-1)!)
      if (lines.at(-1)!.length === 0) {
        lines.pop()
      }
    }
    if (index > 0 && lines.length > 0) {
      trimLineStart(lines[0]!)
      if (lines[0]!.length === 0) {
        lines.shift()
      }
    }
    if (lines.length === 0) {
      return
    }
    const last = blocks.at(-1)
    if (last && last.quote === quote) {
      // Spreading a long quote into `push()` would exceed the limit of arguments.
      for (const line of lines) {
        last.lines.push(line)
      }
    } else {
      blocks.push({ quoted: quote !== undefined, quote, lines })
    }
  })
  return blocks
}

function trimLineStart(line: Line) {
  while (line[0] && isPlainText(line[0])) {
    line[0].text = line[0].text.trimStart()
    if (line[0].text !== "") {
      return
    }
    line.shift()
  }
}

function trimLineEnd(line: Line) {
  for (let last = line.at(-1); last && isPlainText(last); last = line.at(-1)) {
    last.text = last.text.trimEnd()
    if (last.text !== "") {
      return
    }
    line.pop()
  }
}

/** Whether the spaces of a run are ordinary spaces of the text, unlike the ones of code. */
function isPlainText({ url, code }: Run) {
  return url === undefined && !code
}

/** Splits runs into the longest spans that have or do not have a style, so that adjacent runs share one pair of markers. */
export function splitByStyle(
  runs: readonly Run[],
  style: keyof Style,
): { styled: boolean; runs: Run[] }[] {
  const spans: { styled: boolean; runs: Run[] }[] = []
  for (const run of runs) {
    const last = spans.at(-1)
    if (last && last.styled === run[style]) {
      last.runs.push(run)
    } else {
      spans.push({ styled: run[style], runs: [run] })
    }
  }
  return spans
}
