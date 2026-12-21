import type { Node } from "./message"

/**
 * Replaces nodes from the innermost to the outermost.
 *
 * `replace` receives a node whose content is already replaced, and its result is not replaced again.
 */
export function mapNodes(
  nodes: readonly Node[],
  replace: (node: Node) => readonly Node[],
): readonly Node[] {
  return nodes.flatMap(node => {
    switch (node.type) {
      case "bold":
      case "italic":
      case "quote":
        return replace({ ...node, content: mapNodes(node.content, replace) })
      case "join":
        return replace({
          ...node,
          parts: node.parts.map(part => mapNodes(part, replace)),
          separator: mapNodes(node.separator, replace),
        })
      default:
        return replace(node)
    }
  })
}
