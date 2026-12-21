# Decisions

## API

- [Parts with equal channels](decisions/api/parts-with-equal-channels.md): every channel describes a part, rather than roles of links, one plain text alternative, or a default view.
- [Clickable URLs](decisions/api/clickable-urls.md): formats show a link with an unknown scheme as text unless its URL is trusted, rather than throw, forbid some schemes, or check nothing.

## Formats

- [Contextual escaping in Mattermost](decisions/formats/contextual-escaping.md): escaping characters only where they would be markup, rather than everywhere, or only in interpolated values.

## Testing

- [Package tests on the sources](decisions/testing/package-tests-on-sources.md): the tests resolve the package name to `src/`, and a package test of its own checks the packed package as a consumer installs it, rather than every test on the built package.
