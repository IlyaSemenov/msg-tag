# Contextual escaping in Mattermost

All text of a message is literal, including the template that the developer writes, so the format escapes it all.

`mattermost` escapes a character only where it would be markup: `1.` at the start of a line, but not the period at the end of a sentence.

The alternatives:

- Escaping every special character is much simpler and safe in the parsers.
  But the output, which previews and logs show as it is, becomes hard to read, as in `Done \(v1\.2\)`, and URLs in text break.
- Leaving the template unescaped, as the text of the developer, also keeps it readable.
  But then the same string means different things in the template and in an interpolated value, and a period of the template can make a list of an interpolated number.
