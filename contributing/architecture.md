# Architecture

A message is a tree of nodes, and a format turns it into its output, usually a string.
A message goes through these steps:

1. `msg`, `joinMessages`, and the functions of `src/parts/` compose the tree without knowing the channel (`src/msg.ts`, `src/join-messages.ts`, `src/message.ts`).
2. `render` of `defineChannels` replaces custom parts with built-in ones for the channel (`src/channels.ts`).
3. The overrides of the channel replace built-in parts (`src/override-parts.ts`).
4. The format lays the built-in parts out into blocks of lines and serializes them (`src/layout.ts`, `src/formats/`).

## Messages

- Every channel describes a custom part, and none is a default for the others; [a decision](decisions/api/parts-with-equal-channels.md) weighs the alternatives.
- The package exports each built-in part by its name, like a part of an application, rather than an object with all of them, which bundlers would keep whole.
- Each built-in part is a module of `src/parts/` with its function and its node.
  To add one, add its node to `BuiltInNode` in `src/message.ts` and its function to `src/index.ts`; then TypeScript points at most of the code that has to handle it, apart from `overrideParts`.
- The nodes are internal: `Message` is opaque, so that new kinds of nodes do not break users.
- Everything that a user passes as a string stays literal text up to the format, which alone escapes it.
  Parts and overrides return messages rather than output of the format, because escaping depends on the neighbors of the text.
- `join` stays a node until the layout, because a part can be empty in one channel and not in another.
- Composing never throws for a string: user data must not lose a notification.
- The type parameter of `Message` is contravariant: a message with parts of some channels is assignable to a message of any of these channels, and a message without custom parts to a message of any channel.
  A format accepts `Message` without a type argument, that is `Message<unknown>`, so TypeScript rejects a message with custom parts outside of `render`.

## Layout

`layOut` in `src/layout.ts` gives all formats one view of the message:

- A block consists of lines, and a line of runs.
  A run, a term of typography, is a continuous piece of text of one style: `Hi, <b>Alice</b>!` has three.
- Formatting is flat: a run has a set of styles, code has no other style, and an inner quote becomes lines of the outer one.
- Adjacent text of one style is one run.
  A format must escape text only after this merge: `1` and `. a` are harmless apart and make a list together.
- The line breaks around quotes are decided here, and a format only chooses how to separate blocks.

## Mattermost

The output has to be read in the same way by two parsers: the [fork of marked](https://github.com/mattermost/marked/tree/467bc9e99fc75d69424188dfbea7fe0409a9fc15) of the web and desktop applications, and the [fork of commonmark.js](https://github.com/mattermost/commonmark.js/tree/8ddb5a71c538bd7220fd90c014639147914a0ffb) of the mobile ones.
Both make links of addresses in text by themselves, and the mobile one also parses mentions, hashtags, emoticons, and email addresses.
`src/formats/mattermost.ts` escapes a character only where one of them would take it for markup, and the comments there tell where they differ; [a decision](decisions/formats/contextual-escaping.md) weighs the alternatives.

`src/formats/mattermost-parsers.test.ts` reads the output with both parsers, and compares what a reader sees with the layout, for typical and random messages.
Both development dependencies are pinned to the versions of the links above: `mattermost-marked` to the commit, because the fork has no releases, and `@mattermost/commonmark` to the version in `package.json` of the [mobile application](https://github.com/mattermost/mattermost-mobile/blob/a0149149ea4370d45e0528041ebf844d70d83658/package.json).
Change a dependency and its link together.

- Mattermost turns the symbol for a newline, `␤`, into a line break even in code, and no-break spaces into ordinary ones, before it parses the text; the mobile applications remove U+FFFC, the object replacement character.
- An exclamation mark before a link must be escaped, or the link becomes an image.
- Text after a quote needs a blank line, or it continues the quote.
- The parsers recognize the markers of bold and italic text by the characters around them.
  A letter outside that would prevent it becomes an HTML entity, which starts and ends with punctuation: `**Done!**&#78;ext`.
  Where the neighbor is a marker or code, which cannot be an entity, a zero-width space separates them.
- Italic text has underscores, which are clear next to `**`, except next to a mention or a colon, which could begin an emoji: the mobile applications would include the underscore.
- Italic text has no backslash escapes in the web application, so the asterisks and underscores in it are HTML entities.
- An address in text can include the markup after it, up to a space.
  When there is markup in its word or next to it, a web address becomes an explicit link, and in another address, such as `x.org/_a_` or `https://x.org:bad`, an entity prevents the link.

## Telegram

`src/formats/telegram-html.ts` follows the [parser of Telegram](https://github.com/tdlib/td/blob/f10611ee1f03f91ddae8185483a1ccfd3d664668/td/telegram/MessageEntity.cpp#L3363), which is not a parser of HTML:

- A null character inside a tag makes the whole message invalid, so `link` encodes it.
- For an empty `href`, the text of the link is taken for its URL.
- Only `http:`, `https:`, `tg:`, `ton:`, and `tonsite:` links are supported; others are dropped without an error, or changed, as `mailto:a@x.org` to `http://mailto:a@x.org`.
  A host with characters that Telegram does not allow, such as `https://a{b}.org`, is dropped too.
  `canLink` is stricter than the parser rather than a copy of it: a link shown as text loses nothing.

## Links

A format passes `canLink` to `layOut`, which turns the links that the format cannot make clickable into text with the URL; `plain` rejects all of them.
This happens after the overrides of the channel, so that an override can replace a URL; [a decision](decisions/api/clickable-urls.md) weighs the alternatives.

In Mattermost, such text can still become a link, because the clients recognize addresses in any text.
`renderText` prevents it only for an address with markup in its word or next to it, which would be read as a part of the address.
