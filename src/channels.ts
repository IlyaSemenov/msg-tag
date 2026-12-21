import { mapNodes } from "./map-nodes"
import type { Message, MessageContent, Node } from "./message"
import { createMessage, getNodes } from "./message"

/**
 * Tells in an error why the views of a part cannot be checked: the type of the formats, such as `Record<string, ...>`, does not name the channels.
 *
 * Exported, because the inferred type of `defineChannels` refers to it.
 */
export interface DeclareFormatsWithSatisfiesRecord {
  formatsDoNotNameChannels: never
}

/**
 * Defines the channels of an application, each with the format that renders its messages.
 *
 * A format is any function of a message, such as `mattermost`, `telegramHtml`, `plain`, or a function that wraps one of them.
 *
 * @example
 * const { definePart, render } = defineChannels({ mattermost, email: plain })
 */
export function defineChannels<const Formats extends Record<string, (message: Message) => unknown>>(
  formats: Formats,
) {
  type Channel = keyof Formats & string

  // No channel is a default for the others; see contributing/decisions/api/parts-with-equal-channels.md.
  function definePart<Args extends unknown[] = []>(
    // `{}` has all the keys of a type only if the type names none, as `Record<string, ...>` or a record of `mail-${string}`.
    views: {} extends Record<keyof Formats, unknown>
      ? DeclareFormatsWithSatisfiesRecord
      : {
          // Optional channels have to be described too, since a message with the part supports them.
          [Name in Channel]-?: (...args: Args) => string | Message<Name>
        },
  ): (...args: Args) => Message<Channel> {
    return (...args) =>
      createMessage([
        {
          type: "custom",
          resolve: channel =>
            getNodes(
              (views as Record<string, (...args: Args) => MessageContent<never>>)[channel]!(
                ...args,
              ),
            ),
        },
      ])
  }

  const render = Object.fromEntries(
    Object.entries(formats)
      // An optional channel can be `undefined`.
      .filter(([, format]) => (format as typeof format | undefined) !== undefined)
      .map(([channel, format]) => [
        channel,
        (message: Message<never>) =>
          format(createMessage(resolveNodes(getNodes(message), channel))),
      ]),
  ) as unknown as {
    // Mapping over the keys of `Formats` itself keeps optional channels optional.
    [Name in keyof Formats as Name extends string ? Name : never]: (
      message: Message<Name>,
    ) => ReturnType<NonNullable<Formats[Name]>>
  }

  return {
    /**
     * Defines a part of messages that looks different in different channels.
     *
     * Returns a function that creates the part from its arguments.
     * Each channel receives the same arguments and returns text or a message, which can contain other parts.
     */
    definePart,
    /** The functions that render a message for each of the channels. */
    render,
  }
}

/** Replaces custom parts, including the ones that other custom parts return, with built-in parts for a channel. */
function resolveNodes(nodes: readonly Node[], channel: string): readonly Node[] {
  return mapNodes(nodes, node =>
    node.type === "custom" ? resolveNodes(node.resolve(channel), channel) : [node],
  )
}
