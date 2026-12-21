// The development dependency `mattermost-marked`, the parser of the web and desktop applications of Mattermost, has no types of its own.
declare module "mattermost-marked" {
  function marked(
    markdown: string,
    options: {
      renderer: marked.Renderer
      sanitize: boolean
      gfm: boolean
      tables: boolean
      mangle: boolean
      urlFilter: (url: string) => boolean
    },
  ): string
  namespace marked {
    class Renderer {
      link(href: string, title: string | null, text: string): string
    }
  }
  export default marked
}
