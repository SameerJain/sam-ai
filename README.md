# sam.ai

A chatbot that answers as me, Sameer. Ask it about trains, Smash, code or lead in the water.

**Try it:** https://sam-ai-olive.vercel.app

![Asking sam.ai why trains are so important, and its answer](docs/chat.jpg)

![The start page, with three questions to try](docs/home.jpg)

## What it does

- Answers in my voice, using Claude. It can search the web and lists its sources when it does.
- Looks at a picture if you add one. Your browser shrinks it first.
- Knows Buffalo's Smash players. When you name one, it looks up their results on [Samatracker](https://samatracker.vercel.app).
- Shows the reply as it's written. You can stop it, or retry if it fails.
- Also answers `/samai` in my Discord bot.

There are no accounts, and nothing is saved in your browser. **Every chat is saved on the server, along with the sender's IP address and rough location, and I can read them.** Don't type anything private.

It's an AI, so it can be wrong, and it can say things I never would.

## How it's built

Next.js and React on Vercel, the Anthropic SDK, and Postgres for the chat log. If the database is down, chat still works.

| | |
| --- | --- |
| `app/page.js` | the chat page |
| `app/api/chat/route.js` | checks each message, asks Claude and streams the reply |
| `app/admin/` | the chat log, behind a password |
| `lib/limits.js` | every size, time and rate limit |
| `lib/samatracker.js` | the Smash player lookup |

## Run it yourself

You need Node 20.9 or newer.

```
npm install
npm run dev
```

The page opens without any setup. To get answers, put these in `.env.local`:

| | |
| --- | --- |
| `ANTHROPIC_API_KEY` | from the [Claude Console](https://platform.claude.com) |
| `SAM_PERSONA` | who the bot should be, in plain words. Mine is private, so write your own |
| `POSTGRES_URL` | optional, saves chats |
| `ADMIN_SECRET` | optional, the password for `/admin` |

`npm test` runs the tests. `npm run build && npm run stress` tries hard cases against a pretend Claude, so it costs nothing.
