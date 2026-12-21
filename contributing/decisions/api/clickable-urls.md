# Clickable URLs

A notification can have links with URLs from users, and must not be lost because of a bad one.
What a URL can do depends on the client: a browser runs `javascript:`, the mobile application of Mattermost passes other schemes on to the device, which can start an application, and Telegram drops the links that it does not support without a notice.

Each format makes links only of the URLs that it knows to work, and shows a link with another URL as `text (url)`.
`trustedUrl` allows the other URLs that the chat supports for one link, because only the code that creates the link knows where its URL comes from: any scheme that Mattermost does not block in `mattermost`, and the schemes of TON and URLs with a user name in `telegramHtml`.

The alternatives:

- Throwing an error shows a mistake to the developer at once.
  But the URL of a user then loses the whole notification, and an application that wants to replace only the bad link has to repeat the rules of the format.
- Showing only the text of the link hides from the reader that there was a URL.
- A list of forbidden schemes lets deep links work without an option.
  But it is complete only for a known client: `javascript:`, `vbscript:`, and `data:` are the dangerous schemes of a browser, not of a device.
- No check leaves the safety to the clients and makes the API smaller, but every application then has to remember to check the URLs of its users.
- A list of schemes for a channel, or a function that checks a URL, does not distinguish the URLs of the application from the URLs of users.
  An application that needs it writes an override of `link`.
