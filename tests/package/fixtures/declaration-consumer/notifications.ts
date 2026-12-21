// Uses the modules of the consumer through their emitted declarations; each checked call stays on one line, where every version of TypeScript reports its error.

import { bold, composeOpened, greeting, render, title } from "../declarations/notifications.js"

const text: string = render.email(composeOpened("Alice"))
void text
render.mattermost(bold(greeting))

// @ts-expect-error The text is a string.
title(3, "https://example.org")

// @ts-expect-error The channel is unknown.
render.sms(greeting)
