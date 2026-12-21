/** Makes one line of text: replaces line breaks and the spaces around them with one space, and keeps other spaces. */
export function joinLines(text: string): string {
  // One pass over the spaces: `\s*\n\s*` takes quadratic time on a long run of them.
  return text.replace(/\s+/g, spaces => (/[\n\v\f\r\u2028\u2029]/.test(spaces) ? " " : spaces))
}
