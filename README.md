# msg-tag

Compose messages with tagged template literals and render them as Mattermost Markdown, Telegram HTML, or plain text.

```ts
import { bold, link, mattermost, msg, plain, telegramHtml } from "msg-tag"

const message = msg`${bold("Alice")} opened a new issue ${link("[Safari] Blank login page", "https://example.org/issues/42")}.`

mattermost(message)
// **Alice** opened a new issue [\[Safari\] Blank login page](https://example.org/issues/42).

telegramHtml(message)
// <b>Alice</b> opened a new issue <a href="https://example.org/issues/42">[Safari] Blank login page</a>.

plain(message)
// Alice opened a new issue [Safari] Blank login page (https://example.org/issues/42).
```

Each format escapes the text by its own rules, so names and titles from users cannot break the message or add markup to it.
When a chat and an email need different wording, [define the parts that differ](#show-a-part-differently-in-each-channel) once instead of writing every message twice.

## Install

```sh
npm install msg-tag
```

msg-tag runs on Node.js 24 or newer and Bun 1.4 or newer.
The package is published as ESM only and has no dependencies.

The type definitions require TypeScript 6.0 or newer.

## Format text

These functions add formatting, which every format shows in its own way:

```ts
import { bold, code, italic, link, quote } from "msg-tag"
```

### Bold and italic text

```ts
const status = bold("Done")

mattermost(status) // **Done**
telegramHtml(status) // <b>Done</b>
plain(status) // Done

const note = italic("edited")

mattermost(note) // _edited_
telegramHtml(note) // <i>edited</i>
plain(note) // edited
```

### Code

```ts
const command = code("npm install")

mattermost(command) // `npm install`
telegramHtml(command) // <code>npm install</code>
plain(command) // npm install
```

Code is shown within a line, and is never bold or italic.

### Links

```ts
const issue = link("Crash on startup", "https://example.org/issues/7")

mattermost(issue) // [Crash on startup](https://example.org/issues/7)
telegramHtml(issue) // <a href="https://example.org/issues/7">Crash on startup</a>
plain(issue) // Crash on startup (https://example.org/issues/7)
```

Pass the original text even if it comes from a user: line breaks in it become spaces, and if it is blank, the URL is shown instead.
If the URL is blank, only the text is shown.

The URL can come from a user too: chats show a link with a malformed or an unusual URL as `plain` does.
To make links with other schemes, see [Link to other applications](#link-to-other-applications).

### Quotes

```ts
const comment = quote("Fixed in 1.2.\nPlease update.")

mattermost(comment)
// > Fixed in 1.2.
// > Please update.

telegramHtml(comment)
// <blockquote>Fixed in 1.2.
// Please update.</blockquote>

plain(comment)
// > Fixed in 1.2.
// > Please update.
```

## Compose messages

Interpolate strings and formatted text into a `msg` template:

```ts
const moved = msg`${bold("Alice")} moved ${issue} to ${status}.`

mattermost(moved)
// **Alice** moved [Crash on startup](https://example.org/issues/7) to **Done**.
```

The result is a message, just like the result of `bold()`, so messages can be parts of other messages:

```ts
function formatActor(actor: { name: string; isBot: boolean }) {
  return actor.isBot ? msg`${actor.name} (bot)` : bold(actor.name)
}

msg`${formatActor(actor)} moved ${issue} to ${status}.`
```

`bold()`, `italic()`, and `quote()` accept messages too, such as `bold(issue)`.

A quote always takes lines of its own, so put it right after the text.
Interpolate an empty string to leave out an optional part, together with the line break of a quote:

```ts
const message = msg`${moved}${reason ? quote(reason) : ""}`

plain(message)
// Alice moved Crash on startup (https://example.org/issues/7) to Done.
// > Fixed in 1.2.
// > Please update.
```

All strings are literal text, including the template itself, and only parts add formatting:

```ts
mattermost(msg`**Done**`) // \*\*Done\*\*
```

Convert other values to strings explicitly, for example with `String(count)`.

## Join messages

`joinMessages()` works like `Array.prototype.join()`, but skips empty strings and messages:

```ts
import { joinMessages } from "msg-tag"

const names = joinMessages([bold("Alice"), "", bold("Bob")], ", ")

mattermost(msg`Assigned to ${names}.`)
// Assigned to **Alice**, **Bob**.
```

The separator can be a message too, and is empty by default.

## Send messages

msg-tag formats messages, and your existing client sends them:

- `mattermost(message)`: pass the result as the `message` field of a post.
- `telegramHtml(message)`: pass the result as `text` together with `parse_mode: "HTML"`.

Chats recognize some text without any markup, such as URLs, `@mentions`, `#hashtags`, and `:emoji:`, and msg-tag does not prevent that.
In particular, a name from a user that contains `@channel` can notify the channel.

## Change how formatting looks

`overrideParts` creates a format that shows some of the formatting in another way.
For example, leave URLs out of emails that have a button with the link:

```ts
import { overrideParts } from "msg-tag"

const email = overrideParts(plain, { link: text => text })

email(moved)
// Alice moved Crash on startup to Done.
```

An override returns text or a message, and the format escapes it:

```ts
const chat = overrideParts(mattermost, {
  link: (text, url, options) => link(text, addSource(url, "chat"), options),
})
```

You can override every kind of formatting: `bold`, `italic`, and `quote` receive the content as a message, and `code` receives the text.
The content that an override receives already has the other overrides applied, and the overrides of the same `overrideParts` do not apply to what it returns.

## Show a part differently in each channel

An override changes all links of a format, but sometimes only a certain part of messages has to differ.
Suppose that issue titles are links in a chat, but quoted text in emails and text messages.
List the channels of your application with their formats, and define the title as a part of messages:

```ts
import { defineChannels, link, mattermost, msg, plain } from "msg-tag"

const { definePart, render } = defineChannels({
  mattermost,
  email: plain,
  sms: plain,
})

const title = definePart<[text: string, url: string]>({
  mattermost: (text, url) => link(text, url),
  email: text => `“${text}”`,
  sms: text => `"${text}"`,
})
```

Use the part in any message, and render the message for a channel:

```ts
const message = msg`Alice opened a new issue ${title("Crash on startup", "https://example.org/issues/7")}.`

render.mattermost(message)
// Alice opened a new issue [Crash on startup](https://example.org/issues/7).

render.email(message)
// Alice opened a new issue “Crash on startup”.

render.sms(message)
// Alice opened a new issue "Crash on startup".
```

The type argument of `definePart` lists the arguments of the part, and every channel receives them.
When you add a channel, TypeScript points at every part that does not describe it yet.

A channel returns text or a message for the part, and its format escapes it.
Return an empty string to leave the part out, and use other parts to build a larger one:

```ts
const comment = definePart<[author: string, text: string]>({
  mattermost: (author, text) => quote(msg`${bold(author)}: ${text}`),
  email: (author, text) => ` ${author} commented: “${text}”.`,
  sms: () => "",
})
```

If a part is composed in the same way for all channels, write an ordinary function that returns a message.

To annotate a message with such parts, name its channels: `Message<keyof typeof render>`.

A channel accepts any function of a message as its format.
Pass a format from [`overrideParts`](#change-how-formatting-looks) to apply the overrides to what the parts return too, or return the fields of a Telegram Bot API request:

```ts
const { render } = defineChannels({
  telegram: message => ({ text: telegramHtml(message), parse_mode: "HTML" as const }),
})
```

## Link to other applications

Only URLs with well-known schemes become links.
Allow a link to open another application with `trustedUrl`:

```ts
const channel = link("Open the channel", "slack://channel?id=C1", { trustedUrl: true })

mattermost(channel) // [Open the channel](slack://channel?id=C1)
```

Do this only for URLs that do not come from users: chats and devices can run scripts and commands from some URLs.
Without `trustedUrl`, the URL is shown as text:

```ts
mattermost(link("Open the channel", "slack://channel?id=C1"))
// Open the channel (slack://channel?id=C1)
```

These URLs become links without it:

- `mattermost`: `https:`, `http:`, `mailto:`, `tel:`, and `ftp:` URLs, and paths that start with `/`, such as `/issues/7`.
- `telegramHtml`: `https:` and `http:` URLs with a domain or an IP address, except those with a user name, and `tg://` URLs, such as `tg://user?id=1`.

With `trustedUrl`, `mattermost` makes links of URLs with any scheme except `javascript:`, `vbscript:`, and `data:`, which Mattermost blocks, and `telegramHtml` of `ton://` and `tonsite://` URLs and those with a user name, because Telegram supports no others.

To allow fewer URLs in links, [override `link`](#change-how-formatting-looks), and return the text when the URL does not suit you.
A chat can still make a link of an address in text by itself, so this does not guarantee that a message has no other links.

## API

### Compose

- `` msg`...` ``: composes a message from text, strings, and messages.
- `joinMessages(parts, separator?)`: joins strings and messages, skipping the empty ones.
- `bold(content)`, `italic(content)`: make a string or a message bold or italic.
- `code(text)`: shows a string as code within a line.
- `link(text, url, options?)`: creates a link; the text is shown on one line, and if it is blank, the URL is shown instead.
  - `trustedUrl`: allows any URL that the chat supports.
- `quote(content)`: quotes a string or a message.

### Render

- `mattermost(message)`, `telegramHtml(message)`, `plain(message)`: render a message as a string.
- `overrideParts(format, overrides)`: creates a format that shows `bold`, `italic`, `code`, `link`, or `quote` in another way.
- `defineChannels(formats)`: defines the channels of an application.
  - `definePart<Args>(views)`: defines a part that looks different in different channels, and returns a function that creates it.
  - `render.<channel>(message)`: renders a message for the channel.

### Types

- `Message<Channel>`: a message; without a type argument, a message that any format can render.
- `MessageContent<Channel>`: a string or a message.
- `LinkOptions`: the options of `link()`.
- `PartOverrides`: the overrides of `overrideParts`.
