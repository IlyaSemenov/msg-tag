// Exports values whose types are inferred from the package, without importing the types by name, so that the entry point must export them.

import type { PartOverrides } from "msg-tag"
import { bold, defineChannels, link, plain, quote } from "msg-tag"

export const greeting = bold("Hello")
export const createLink = link
export const createQuote = quote

declare const overrides: PartOverrides
export const linkOverride = overrides.link

declare const formats: Record<string, typeof plain>
export const dynamicChannels = defineChannels(formats)

export function configure<Formats extends Record<string, typeof plain>>(formats: Formats) {
  return defineChannels(formats)
}
