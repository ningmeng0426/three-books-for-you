/* Offline tests for Three Books For You core logic.
 * Run: node test.js   (exit code 0 = all pass) */
const assert = require("assert");
const B = require("./booklet.js");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ok - " + name);
}

console.log("catalog");
check("at least 10 interests, each with at least 4 real books", () => {
  assert.ok(B.INTERESTS.length >= 10, B.INTERESTS.length);
  for (const k of B.INTERESTS) {
    assert.ok(B.CATALOG[k].length >= 4, k);
    for (const b of B.CATALOG[k]) assert.ok(b.t && b.a && b.why.length > 30, k + ": " + b.t);
  }
});

console.log("success path");
check("valid input builds cover data + 3 distinct books + letter", () => {
  const input = { name: "Maya", interests: ["Fiction", "Travel", "Slow Living"], message: "For quiet evenings.", from: "Sam" };
  assert.strictEqual(B.validate(input).ok, true);
  const bk = B.buildBooklet(input);
  assert.strictEqual(bk.name, "Maya");
  assert.strictEqual(bk.books.length, 3);
  assert.strictEqual(new Set(bk.books.map((b) => b.title)).size, 3, "books must not repeat");
  assert.strictEqual(bk.message, "For quiet evenings.");
  assert.strictEqual(bk.from, "Sam");
  for (const b of bk.books) assert.ok(b.fit.includes("Maya") && b.why && b.author);
});
check("books spread across chosen interests", () => {
  const bk = B.buildBooklet({ name: "Leo", interests: ["Sci-Fi", "Mystery", "Nature"], message: "", from: "" });
  assert.deepStrictEqual(new Set(bk.books.map((b) => b.tag)), new Set(["Sci-Fi", "Mystery", "Nature"]));
});
check("empty message falls back to a default letter", () => {
  const bk = B.buildBooklet({ name: "Ana", interests: ["History"], message: "  ", from: "" });
  assert.ok(bk.message.length > 20);
});

console.log("changed input");
check("different recipient reshuffles picks", () => {
  const a = B.buildBooklet({ name: "Maya", interests: ["Fiction"], message: "", from: "" }).books.map((b) => b.title);
  const b = B.buildBooklet({ name: "Jonas", interests: ["Fiction"], message: "", from: "" }).books.map((x) => x.title);
  assert.notDeepStrictEqual(a, b);
});
check("different interests change the shelf", () => {
  const a = B.buildBooklet({ name: "Maya", interests: ["Fiction"], message: "", from: "" }).books.map((b) => b.title);
  const b = B.buildBooklet({ name: "Maya", interests: ["Business"], message: "", from: "" }).books.map((x) => x.title);
  assert.ok(a.every((t) => !b.includes(t)));
});
check("same input is deterministic (share link shows the same booklet)", () => {
  const input = { name: "Maya", interests: ["Fiction", "Travel"], message: "hi", from: "Sam" };
  assert.deepStrictEqual(B.buildBooklet(input), B.buildBooklet(input));
});

console.log("failure states");
check("empty name is a friendly error", () => {
  const v = B.validate({ name: "  ", interests: ["Fiction"], message: "", from: "" });
  assert.strictEqual(v.ok, false);
  assert.ok(v.errors.some((e) => /name/i.test(e)));
});
check("no interests is a friendly error", () => {
  const v = B.validate({ name: "Maya", interests: [], message: "", from: "" });
  assert.strictEqual(v.ok, false);
  assert.ok(v.errors.some((e) => /interest/i.test(e)));
});
check("more than 3 interests is rejected", () => {
  const v = B.validate({ name: "Maya", interests: ["Fiction", "Travel", "Nature", "Mystery"], message: "", from: "" });
  assert.strictEqual(v.ok, false);
});
check("unknown interests are ignored, not crashed on", () => {
  const v = B.validate({ name: "Maya", interests: ["Underwater Basket Weaving"], message: "", from: "" });
  assert.strictEqual(v.ok, false); // nothing valid left -> friendly error
});

console.log("share link codec");
check("encode/decode round-trips, incl. Chinese + emoji", () => {
  const input = { name: "小满", interests: ["Fiction", "Nature"], message: "圣诞快乐 🎄 明年一起去看海。", from: "柠檬" };
  const hash = B.encodeShare(input);
  assert.ok(hash.startsWith("#b="));
  assert.deepStrictEqual(B.decodeShare(hash), input);
});
check("decoded share rebuilds the identical booklet", () => {
  const input = { name: "Maya", interests: ["Psychology", "Food & Cooking"], message: "Eat well.", from: "Sam" };
  const back = B.decodeShare(B.encodeShare(input));
  assert.deepStrictEqual(B.buildBooklet(back), B.buildBooklet(input));
});
check("garbage hash decodes to null (error state, no crash)", () => {
  assert.strictEqual(B.decodeShare("#b=!!!not-base64!!!"), null);
  assert.strictEqual(B.decodeShare(""), null);
  assert.strictEqual(B.decodeShare("#other=1"), null);
});

console.log("nebius server path (mocked, no real key)");
const S = require("./server.js");
const goodBooks = JSON.stringify({ books: [
  { title: "Pachinko", author: "Min Jin Lee", tag: "Fiction", fit: "For Maya.", why: "Four generations, warm and unputdownable, perfect for winter evenings." },
  { title: "In Patagonia", author: "Bruce Chatwin", tag: "Travel", fit: "For Maya.", why: "Fragments and eccentrics at the end of the world, beautifully told." },
  { title: "Four Thousand Weeks", author: "Oliver Burkeman", tag: "Slow Living", fit: "For Maya.", why: "The sanest book about time; you cannot do everything, and that is fine." },
]});
const input = { name: "Maya", interests: ["Fiction", "Travel"], message: "", from: "" };

(async () => {
  // no key -> simulated editorial + telemetry marked simulated
  let r = await S.handlePick(input, {}, async () => { throw new Error("must not be called"); });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.telemetry.simulated, true);
  assert.strictEqual(r.body.books.length, 3);
  passed++; console.log("  ok - no key -> simulated editorial, badge telemetry simulated");

  // live-shaped mock -> real telemetry, tokensPerSec computed from usage
  const env = { NEBIUS_API_KEY: "test-key-not-real", NEBIUS_MODEL_ID: "some/open-model" };
  r = await S.handlePick(input, env, async (url, opts) => {
    assert.strictEqual(url, "https://api.tokenfactory.nebius.com/v1/chat/completions");
    assert.strictEqual(opts.headers.Authorization, "Bearer test-key-not-real");
    return { ok: true, json: async () => ({
      model: "some/open-model",
      choices: [{ message: { content: goodBooks } }],
      usage: { completion_tokens: 300 },
    })};
  });
  assert.strictEqual(r.body.telemetry.simulated, false);
  assert.strictEqual(r.body.telemetry.model, "some/open-model");
  assert.ok(r.body.telemetry.latencyMs >= 1 && r.body.telemetry.tokensPerSec > 0);
  assert.strictEqual(r.body.books[0].title, "Pachinko");
  passed++; console.log("  ok - mock live call -> books + {model, latencyMs, tokensPerSec}");

  // malformed model output -> editorial fallback, still simulated-labelled
  for (const bad of ["not json at all", "{\"books\":[{\"title\":\"Only One\"}]}",
                     JSON.stringify({books:[{title:"X",author:"Y",why:"short"}]})]) {
    r = await S.handlePick(input, env, async () => ({ ok: true,
      json: async () => ({ choices: [{ message: { content: bad } }] }) }));
    assert.strictEqual(r.body.telemetry.simulated, true, bad);
    assert.strictEqual(r.body.books.length, 3);
  }
  passed++; console.log("  ok - malformed model output (3 shapes) -> editorial fallback");

  // fenced JSON is accepted
  assert.ok(S.parseModelBooks("Here you go:\n```json\n" + goodBooks + "\n```"));
  passed++; console.log("  ok - fenced JSON output parses");

  // HTTP error + network throw -> fallback, no crash
  r = await S.handlePick(input, env, async () => ({ ok: false, status: 429 }));
  assert.strictEqual(r.body.telemetry.simulated, true);
  r = await S.handlePick(input, env, async () => { throw new Error("down"); });
  assert.strictEqual(r.body.telemetry.simulated, true);
  passed++; console.log("  ok - HTTP error / network failure -> editorial fallback");

  // invalid input -> 400 with friendly errors, model never called
  r = await S.handlePick({ name: "", interests: [] }, env, async () => { throw new Error("must not be called"); });
  assert.strictEqual(r.status, 400);
  passed++; console.log("  ok - invalid input -> 400 before any model call");

  console.log(`\nAll ${passed} tests passed.`);
})().catch((e) => { console.error(e); process.exit(1); });
