/* Three Books For You — tiny server (Node, zero dependencies).
 *
 * Run:  node server.js            -> http://localhost:8000
 * Live Nebius picks (bring your own key; no pre-issued credit):
 *   NEBIUS_API_KEY=... NEBIUS_MODEL_ID=<open-model-id> node server.js
 *
 * The key is read ONLY here, server-side, from the environment. It is
 * never sent to the browser and must never be committed to the repo.
 * Without a key, /api/pick returns editorial picks and telemetry marked
 * simulated, and the UI badge says "Simulated" — no fake AI claims.
 *
 * Every /api/pick response carries telemetry {model, latencyMs,
 * tokensPerSec, simulated} so judges can see the run badge.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const B = require("./booklet.js");

const API_BASE = "https://api.tokenfactory.nebius.com/v1";

function simulatedResult(input, startedAt, note) {
  const booklet = B.buildBooklet(input);
  return {
    books: booklet.books,
    telemetry: {
      model: "simulated-editorial",
      latencyMs: Math.max(1, Date.now() - startedAt),
      tokensPerSec: null,
      simulated: true,
      ...(note ? { note } : {}),
    },
  };
}

/* Parse + validate model output. Returns books array or null if malformed.
 * Accepts bare JSON or JSON wrapped in a ```json fence / surrounding prose. */
function parseModelBooks(content) {
  if (typeof content !== "string") return null;
  let text = content.trim();
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  if (fence) text = fence[1].trim();
  if (!text.startsWith("{")) {
    const i = text.indexOf("{"), j = text.lastIndexOf("}");
    if (i < 0 || j <= i) return null;
    text = text.slice(i, j + 1);
  }
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return null; }
  const books = Array.isArray(obj) ? obj : obj.books;
  if (!Array.isArray(books) || books.length !== 3) return null;
  const clean = [];
  for (const b of books) {
    if (!b || typeof b.title !== "string" || typeof b.author !== "string" ||
        typeof b.why !== "string" || !b.title.trim() || !b.author.trim() || b.why.trim().length < 20) {
      return null;
    }
    clean.push({
      title: b.title.trim().slice(0, 120),
      author: b.author.trim().slice(0, 80),
      tag: typeof b.tag === "string" && B.INTERESTS.includes(b.tag) ? b.tag : "Fiction",
      why: b.why.trim().slice(0, 400),
      fit: typeof b.fit === "string" && b.fit.trim() ? b.fit.trim().slice(0, 200) : "",
    });
  }
  if (new Set(clean.map((b) => b.title.toLowerCase())).size !== 3) return null;
  return clean;
}

function buildPrompt(input) {
  return [
    `Pick exactly 3 real, published books as a Christmas gift for ${input.name},`,
    `who loves: ${input.interests.join(", ")}. Spread picks across those interests.`,
    `Reply with JSON only, no prose, in this shape:`,
    `{"books":[{"title":"...","author":"...","tag":"<one of: ${B.INTERESTS.join("|")}>",`,
    `"fit":"One warm sentence on why this suits ${input.name}.",`,
    `"why":"Two sentences recommending the book, human and specific, no hype."}]}`,
  ].join("\n");
}

/* Core pick handler — injectable env/fetch for offline tests. */
async function handlePick(input, env = process.env, fetchImpl = globalThis.fetch) {
  const startedAt = Date.now();
  const v = B.validate(input || {});
  if (!v.ok) return { status: 400, body: { errors: v.errors } };

  const apiKey = env.NEBIUS_API_KEY;
  const model = env.NEBIUS_MODEL_ID;
  if (!apiKey || !model) {
    return { status: 200, body: simulatedResult(input, startedAt, "No NEBIUS_API_KEY/NEBIUS_MODEL_ID set") };
  }

  try {
    const res = await fetchImpl(`${API_BASE}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [
          { role: "system", content: "You are a thoughtful bookseller. Reply with JSON only." },
          { role: "user", content: buildPrompt(input) },
        ],
      }),
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (!res.ok) {
      return { status: 200, body: simulatedResult(input, startedAt, `Nebius HTTP ${res.status}; fell back to editorial`) };
    }
    const data = await res.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content : null;
    const books = parseModelBooks(content);
    if (!books) {
      return { status: 200, body: simulatedResult(input, startedAt, "Model output was malformed; fell back to editorial") };
    }
    const completionTokens = data.usage && data.usage.completion_tokens;
    return {
      status: 200,
      body: {
        books,
        telemetry: {
          model: data.model || model,
          latencyMs,
          tokensPerSec: completionTokens ? Math.round((completionTokens / (latencyMs / 1000)) * 10) / 10 : null,
          simulated: false,
        },
      },
    };
  } catch (e) {
    return { status: 200, body: simulatedResult(input, startedAt, "Nebius unreachable; fell back to editorial") };
  }
}

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".md": "text/plain; charset=utf-8" };

function createServer(env = process.env) {
  return http.createServer((req, res) => {
    if (req.method === "POST" && req.url === "/api/pick") {
      let raw = "";
      req.on("data", (c) => { raw += c; if (raw.length > 8192) req.destroy(); });
      req.on("end", async () => {
        let input = null;
        try { input = JSON.parse(raw); } catch (e) { /* handled below */ }
        const { status, body } = await handlePick(input, env);
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(body));
      });
      return;
    }
    const file = req.url === "/" ? "index.html" : req.url.split("?")[0].slice(1);
    if (!["index.html", "booklet.js"].includes(file)) { res.writeHead(404); res.end("Not found"); return; }
    fs.readFile(path.join(__dirname, file), (err, data) => {
      if (err) { res.writeHead(500); res.end("Server error"); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "text/plain" });
      res.end(data);
    });
  });
}

if (require.main === module) {
  const port = process.env.PORT || 8000;
  const live = Boolean(process.env.NEBIUS_API_KEY && process.env.NEBIUS_MODEL_ID);
  createServer().listen(port, () => {
    console.log(`Three Books For You: http://localhost:${port}`);
    console.log(live
      ? `Nebius live mode: model ${process.env.NEBIUS_MODEL_ID} via ${API_BASE}`
      : "Simulated mode (no NEBIUS_API_KEY/NEBIUS_MODEL_ID) — editorial picks, badge will say Simulated.");
  });
}

module.exports = { handlePick, parseModelBooks, buildPrompt, createServer, API_BASE };
