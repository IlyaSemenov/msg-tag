# Parts with equal channels

An application needs one message for several channels where some fragments differ by their meaning: an issue title is a link in a chat and quoted text in an email, while an actor name is bold in a chat and unquoted in an email.

`definePart` describes a fragment for every channel of `defineChannels`:

```ts
const title = definePart<[text: string, url: string]>({
  mattermost: (text, url) => link(text, url),
  email: text => `“${text}”`,
})
```

No channel is the main one, TypeScript requires all of them, and a channel receives the original arguments of the part.
The cost is repetition when two channels show a part in the same way.

The alternatives:

- A role as an option of a link, `link(text, url, { role: "issue" })`, with a formatter in the plain text renderer is less to define.
  But bold text and quotes need roles too, every formatter repeats the same rule, and a misspelled role silently has no effect.
- `msg.alt(content, plainText)` is the smallest API, but has one plain text variant, while an email and a text message can differ.
- A default view that channels override avoids the repetition, but makes one channel the main one, and a new channel silently receives its look.
