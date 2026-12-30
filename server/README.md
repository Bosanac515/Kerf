# How Kerf is hosted

| Part | Where | What it does |
| --- | --- | --- |
| The game | GitHub Pages, from the `main` branch of this repository | Hands out the files. Push a change and it goes live in a minute or two. |
| The domain | `kerf.bosatek.com`, a CNAME record on Cloudflare pointing to `bosanac515.github.io` | The `CNAME` file in this repository tells GitHub to answer for it. |
| The leaderboard | A Cloudflare Worker, `kerf-leaderboard`, with a D1 database, `kerf-scores` | Works out scores and remembers them. |

The game finds the leaderboard through the address in `js/config.js`. Set it to `''` and the game runs without online scores.
Opening https://kerf-leaderboard.hello-fd6.workers.dev should show `"ok":true`.

## Changing the server

You need [Node.js](https://nodejs.org). In this folder:

```
node build.mjs
npx wrangler deploy
```

The first line joins `../js/daily-core.js` and `src/handler.js` into `worker.js`. The second sends it to Cloudflare, and asks
you to sign in the first time. **Run both whenever you change `js/daily-core.js`**, or the game and the server will
disagree about the drawings.

## Good to know

- **Cheating.** The game sends the shape a player made, never a score. The server compares it with the day's drawing
  and works out the score itself, so nobody can just type in 1000. Someone determined could still send a perfect shape.
  To remove one:
  `npx wrangler d1 execute kerf-scores --remote --command "DELETE FROM scores WHERE day='2026-12-30' AND name='Bob'"`
- **What it stores.** The nickname, the score, the time and a random player code. It also keeps a scrambled version of
  the network address for up to three days, mixed with a random secret (`SALT`) that only Cloudflare holds. No emails, no accounts.
- **Floods.** One network can make 100 requests a minute and post 60 scores a day. People looking at the board within a few
  seconds share one database read, so a crowd stays within the free limits.
- **Names** are cut to 16 letters and checked against a short list of rude words. Add more to `RUDE` in `src/handler.js`.
- **Limiting it to the site.** Change `SITE` in `wrangler.jsonc` and deploy again. The copy in your folder then can't
  post scores.
