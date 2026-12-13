# Three Books For You

A Christmas book-gift booklet generator, built for **Merry Shipmas** (Open build + Nebius Power-Up).

Picking a book for someone else is hard. Enter their name, 1–3 interests and your
message, and get a magazine-style mini booklet: a cover, **3 books matched to them**
(each with why it fits), and your letter on the last page. Share it as a link
(the booklet is encoded in the URL hash) or print / save as PDF. No account,
works on a phone.

## Run it locally (one command)

```bash
node server.js
# -> http://localhost:8000
```

No dependencies, no build step. (Static-only also works — `python3 -m http.server`
in this folder — the app then stays in simulated/editorial mode, since there is
no `/api/pick` endpoint.)

## Tests

```bash
node test.js
```

20 offline tests: catalog completeness, success path, changed-input reshuffle,
failure states (empty name / no interests / too many interests), share-link
encode/decode round-trip (incl. Chinese + emoji), and the Nebius server path
with mocked responses — no-key simulated mode, live-shaped telemetry,
malformed model output fallback, HTTP/network failure fallback.

## How book picking works

- **Simulated mode (default, no key):** books come from a hand-picked editorial
  shelf — 12 interests × 4 real books in `booklet.js` — matched deterministically
  to the recipient's name + interests. The run badge in the UI says
  **SIMULATED · editorial picks**. Nothing pretends to be AI.
- **Live mode (Nebius):** `server.js` calls an open model on Nebius Token
  Factory (`https://api.tokenfactory.nebius.com/v1`) to pick and write the
  recommendations. Every response returns telemetry
  `{model, latencyMs, tokensPerSec, simulated}`, shown as a run badge above
  the booklet so judges can see the real model, latency and throughput.
  Malformed model output, HTTP errors or network failures fall back to the
  editorial shelf and the badge flips back to Simulated.

### Going live with Nebius (bring your own key)

There is **no pre-issued Nebius credit** for this event — the key is yours to
provide. The key is read **only server-side** from the environment; it is never
sent to the browser and must never be committed to this repo.

```bash
NEBIUS_API_KEY=<your key> NEBIUS_MODEL_ID=<open-model-id> node server.js
```

On a host (Vercel/Railway/Fly/etc.), set the same two environment variables in
the host's dashboard: `NEBIUS_API_KEY` (server-only secret) and
`NEBIUS_MODEL_ID` (the open model to call). Redeploy/restart and the badge
switches from Simulated to the real model name.

**Verifying real token usage:** each live pick shows `tokensPerSec` in the
badge, computed from the API response's `usage.completion_tokens` ÷ latency.
To cross-check spend, compare against the usage/billing page in your Nebius
Token Factory console — one booklet generation = one chat completion; the
console's request log should show one entry per "Make the booklet" click with
matching token counts. If the badge says Simulated, no tokens were spent.

## 30-second judge walkthrough

1. Open the link. Tap **Try an example** — a finished booklet for "Maya"
   appears instantly (cover, 3 books, letter), badge on top.
2. Change the name to your own and swap one interest chip, press
   **Make the booklet** — the picks reshuffle for the new person.
3. Press **Copy share link**, open it in a private window — the exact same
   booklet, no account. **Print / save as PDF** gives a clean paper copy.
4. Clear the name and press Make — friendly error, no crash. **Start over**
   resets everything.

## Event user counter

The Merry Shipmas user counter snippet ("Connect your app") goes in
`index.html` at the marked comment just above the `<script src="booklet.js">`
tag. It is intentionally **off** in local builds and tests so local visits
never inflate the count — paste it in only once the public link is live.

## Submission TODOs

- [ ] Create the **public GitHub repo** (Nebius requires a public repo URL in
      the submission answers) and push this folder — `.env`/keys never included.
- [ ] Deploy `server.js` to a public HTTPS host; set `NEBIUS_API_KEY` +
      `NEBIUS_MODEL_ID` there if going live with real model picks.
- [ ] Paste the event user counter into `index.html` (see above).
- [ ] Add the public link in My Project; do peer feedback (give 2 / get 2 /
      ship 1 fix) before submitting.

## Launch log (fill in as we go)

- **Launch link:**
- **What changed this week:**
- **Feedback received:**
- **Lessons learned:**

## Files

| File | What it is |
|---|---|
| `index.html` | UI: form, booklet pages, share/print, run badge |
| `booklet.js` | Core logic + editorial catalog (browser & Node) |
| `server.js` | Static server + `/api/pick` Nebius proxy with telemetry |
| `test.js` | Offline test suite (`node test.js`) |
