# Deploying: the app + the free demo AI

Judges and visitors need nothing installed. They get ready-made **sample decks** (always work) and, if you
deploy the Worker below, **live AI generation** on a free shared open-source model.

```
Browser (your app on Vercel/Netlify/...)  --POST /generate-->  Cloudflare Worker  -->  Workers AI (open model)
        |  falls back to bundled sample decks if the Worker is unreachable, rate limited, or out of quota
```

## 1. Deploy the Worker (about 5 minutes)

You need a free Cloudflare account.

```bash
npx wrangler@latest login          # opens the browser once
npm run worker:deploy
```

Wrangler prints your Worker URL, like `https://cryptid-quest-ai.<your-subdomain>.workers.dev`. Check it:

```bash
curl https://cryptid-quest-ai.<your-subdomain>.workers.dev/health
# {"ok":true,"models":["@cf/google/gemma-4-26b-a4b-it","@cf/meta/llama-3.2-3b-instruct"]}
```

- If the deploy complains about the `[[ratelimits]]` block, delete those 6 lines in `worker/wrangler.toml`. The Worker
  has a built-in fallback limiter. (The rate-limit binding needs Wrangler 4.36 or newer; `npx wrangler@latest` is fine.)
- **Stay on the Workers Free plan.** The free allocation is 10,000 Neurons per day, and on the Free plan requests simply
  fail once it is used up (the app then shows sample decks). Only the Paid plan bills beyond it.
- The allowance resets at 00:00 UTC, which is 4:00 PM Pacific in winter.

## 2. Deploy the app (Vercel example; Netlify and Cloudflare Pages work the same way)

1. vercel.com, Add New, Project, import your GitHub repo. It detects Vite (build `npm run build`, output `dist`).
2. Settings, Environment Variables: add `VITE_HOSTED_AI_URL` = your Worker URL, **no trailing slash**.
3. Deploy. Every `git push` to `main` redeploys automatically.

Vite reads the variable at **build time**: if you add or change it later, redeploy.

## 3. Allow your app to call the Worker (CORS)

Edit `worker/wrangler.toml` and put your real app origin in `ALLOWED_ORIGINS` (comma separated, no trailing slash):

```toml
ALLOWED_ORIGINS = "https://your-app.vercel.app,http://localhost:5173"
```

Then `npm run worker:deploy` again. Vercel preview URLs are different origins; add them if you test on previews.

## 4. Verify like a judge

Open your app in a private window: you should land on the demo deck. Study it, then Edit, type a topic, press Generate.
Also press Add on a sample deck. If generation says "could not be reached":

| Symptom | Likely cause |
|---|---|
| Browser console shows a CORS error | Your app origin is not in `ALLOWED_ORIGINS` (step 3) |
| The panel offers no "Free hosted demo" option | `VITE_HOSTED_AI_URL` was not set at build time; set it and redeploy |
| "daily limit" message | The shared free quota is used up; it resets at 00:00 UTC. Sample decks still work. |
| 502 errors | A model was retired. Update `MODELS` in `wrangler.toml` from https://developers.cloudflare.com/workers-ai/models/ |

## 5. Before you submit

- Run the checks above once more on the real URL, **after** your last deploy. Cloudflare retires models over time.
- Check usage in the Cloudflare dashboard (Workers AI). A busy day can use up the free allowance.
- Judges who hit the limit still get the full game through the sample decks. Mention this in your Devpost write-up.
- In your demo video, show live AI generation working (record it before the quota is used up).

## Local development

```bash
cp .env.example .env.local         # set VITE_HOSTED_AI_URL=http://localhost:8787
npm run worker:dev                 # Worker on :8787 (uses real Workers AI; needs `wrangler login`)
npm run dev                        # the app on :5173
```

Or skip the Worker and use Ollama locally (`ollama pull llama3.2:3b`) by choosing "Ollama (local)" in the panel.
