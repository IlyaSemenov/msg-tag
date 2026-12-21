import { composeOpened, render } from "./notifications.ts"

const message = composeOpened("Alice")
console.log(
  JSON.stringify({ mattermost: render.mattermost(message), email: render.email(message) }),
)
