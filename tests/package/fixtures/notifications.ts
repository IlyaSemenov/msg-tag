// A consumer module of the package that exports values whose inferred types come from the package, so that their declarations must name its types.

import { bold, defineChannels, link, mattermost, msg, overrideParts, plain } from "msg-tag"

export const { definePart, render } = defineChannels({
  mattermost,
  email: overrideParts(plain, { link: text => text }),
})

export const title = definePart<[text: string, url: string]>({
  mattermost: (text, url) => link(text, url),
  email: text => `“${text}”`,
})

export function composeOpened(name: string) {
  return msg`${bold(name)} opened ${title("Crash on startup", "https://example.org")}.`
}

export { bold } from "msg-tag"
export const greeting = msg`Hello`
