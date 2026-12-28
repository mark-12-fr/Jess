# Jessss

Private, single-user practice space for client outreach (LinkedIn and email). No login; data is stored in your browser.

## Run

```bash
ollama serve          # if Ollama is not already running
npm install
npm run dev           # http://localhost:3000
```

For daily use: `npm run build && npm start`.

## AI provider

Copy `.env.example` to `.env.local`, add your keys and restart. By default the app tries, in order:

1. Gemini (`GEMINI_API_KEY`)
2. Gemini Lite (same key; a lighter model for when the main one is busy)
3. Groq (`GROQ_API_KEY`)
4. OpenRouter (`OPENROUTER_API_KEY`)
5. Ollama on this computer (`gpt-oss:20b`)

A provider without a key is skipped. One that hits its limit, fails or times out is rested for a while
(as long as it asks, up to an hour) and the next one answers.

Cloud providers receive the client details and messages you submit, and Google may use free-tier content to
improve its products. For confidential clients set `LLM_PROVIDER=ollama` in `.env.local` and restart.

## Layout

- `src/lib/types.ts`, `store.ts`, `stats.ts` - data models, local storage, score maths
- `src/lib/ai/` - schemas, prompts, providers (server only)
- `src/app/api/ai/route.ts` - the only endpoint; validates input
- `src/app/*`, `src/components/` - UI

## Notes

- The server listens on 127.0.0.1 only, because there is no login.
- Data is per browser and per address (`localhost:3000` and `127.0.0.1:3000` are separate).
- Nothing is sent to LinkedIn or email.

## Phone and tablet

`npm run build && npm run start:phone`, then open the printed address on a device on the same Wi-Fi.
There is no login, so anyone on that network can open the app and use your AI model: use trusted Wi-Fi only.
Each device keeps its own data; move it with Export / Import in Settings.
