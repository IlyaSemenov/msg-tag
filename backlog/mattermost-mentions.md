# Mentions of a whole channel in text from users

A name or a title from a user can contain `@channel`, `@all`, or `@here`, and notify everyone in a Mattermost channel:

```ts
mattermost(bold("@channel")) // **@channel**
```

The README warns about it, and `mattermost` leaves such text as it is, because escaping of Markdown does not affect mentions.

To find out on a real server:

- Whether something keeps the text readable without a mention, such as a word joiner (U+2060) or an HTML entity after `@`.
- Whether a permission of the account that sends the messages prevents such mentions, so that applications need nothing from msg-tag.

Open questions:

- How an application mentions a channel on purpose, such as with a part of its own, if text cannot do it.
- Whether to treat mentions of users in the same way.
