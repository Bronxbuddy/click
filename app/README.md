# Click app

The Click app: an installable web app (PWA) for phones and computers. No app store; it updates by itself.

- **This week**: invitations, hangouts and events grouped by day, plans still finding a time, and then it ends.
- **Hangouts, plans and events**: RSVP (I'm in / Maybe / Can't, tap again to take it back), the puzzle guest list, things to bring, a chat for the people invited, add to calendar.
- **Plans**: everyone taps the times they're free; the host picks one and it becomes a hangout.
- **Cliques**: your rings (Closest, Friends, Clicked, Followers) and your cliques.
- **News**: posts from your people from the last week, newest first, then "You're all caught up".
- **Who can see it** is asked every time, starting from the narrowest choice. The app never widens it.

## Two ways to use it

1. **Demo**: made-up friends and plans, stored only in the browser. Nothing is sent anywhere.
2. **A Click server**: sign in with the server's own page (Mastodon-style OAuth, so the app never sees your password). Events, plans, rings and cliques use Click's API (`/api/click/v1`, from the `bonfire_click` extension). On a plain Bonfire server the app still shows your circles and your news, and hides what the server can't do.

## Working on it

```sh
cd app
npm install
npm run dev      # http://localhost:5173
npm run build    # the finished app, in dist/
```

The code: `src/screens/` has one file per screen, `src/data/demo.ts` is the demo, `src/data/bonfire.ts` talks to a server, and `src/data/types.ts` holds the shapes both of them return.

Fonts are bundled (no Google Fonts calls), and nothing is tracked.
