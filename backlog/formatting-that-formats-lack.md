# Formatting that formats lack

Every format shows every built-in part in its own way, and a format without markup for a part shows only its text, as `plain` does with bold text.
This works while the parts are few and lose nothing without markup.
A part whose meaning depends on its markup, such as [strikethrough text](more-formatting.md), or a new format without, for example, code within a line, raises the question of who chooses the replacement: the format, the application, or both.

Preliminary decision: keep the API primitive until an application needs such a part or format.
Until then, a format chooses the replacement, and an application changes it with `overrideParts`.

## Open questions

- Whether a format should declare which parts it supports, so that TypeScript requires an application to describe the others, or whether a silent default is enough.
- Whether the functions of a part or an override need to see the neighbors of the part.
  They return messages, and only the format sees the neighbors: Mattermost chooses between `_` and `*` for italic text by the adjacent characters, merges adjacent bold text, and separates a quote from the text after it.
  A replacement made of text and built-in parts does not need this; one with markup of its own does.
- Whether built-in parts could then be defined with `definePart` too.
  With the current API this is impossible: below `bold` there are no parts to return, only markup, and `mattermost(message)` has to work without `defineChannels`.
- Whether applications should be able to write a format from scratch.
  A format is any function of a message, but the nodes of a message are internal, so a custom format can only wrap an existing one.

## What to check first

Sketch a format for one more application, such as Slack, and strikethrough text in all formats, and see which of the questions they really raise.
