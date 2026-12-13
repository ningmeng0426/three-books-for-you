/* Three Books For You — core logic (browser + Node, no dependencies).
 *
 * Book selection is currently EDITORIAL: a hand-picked catalog below,
 * matched to the recipient's interests. It is labelled in the UI as
 * "editorial picks (simulated AI selection)".
 *
 * TODO (Nebius Power-Up): live AI picks run through server.js, which reads
 * NEBIUS_API_KEY (server-only) and NEBIUS_MODEL_ID from the environment and
 * calls https://api.tokenfactory.nebius.com/v1. There is no pre-issued
 * credit - the key is bring-your-own. Without a key the app stays in
 * editorial/simulated mode and the run badge says so. The browser NEVER
 * holds the key; it only calls our own /api/pick endpoint. */
const NEBIUS_CONFIG = {
  apiBase: "https://api.tokenfactory.nebius.com/v1",
  modelEnvVar: "NEBIUS_MODEL_ID",
  apiKeyEnvVar: "NEBIUS_API_KEY", // server-only, read in server.js
  pickEndpoint: "/api/pick", // our server; returns {books, telemetry}
};

/* Editorial catalog: 12 interests x 4 real books. `why` is the one-line
 * recommendation; the UI wraps it with a personalised fit line. */
const CATALOG = {
  "Fiction": [
    { t: "Pachinko", a: "Min Jin Lee", why: "Four generations of one Korean family in Japan — big, warm and impossible to put down. The kind of novel that makes a long winter evening feel short." },
    { t: "A Gentleman in Moscow", a: "Amor Towles", why: "A count sentenced to live in a grand hotel, and somehow it's the cosiest book imaginable. Charm on every page." },
    { t: "The Remains of the Day", a: "Kazuo Ishiguro", why: "Quiet, restrained, and it lands like a punch in the last ten pages. For readers who like their feelings understated." },
    { t: "Circe", a: "Madeline Miller", why: "Greek myth retold from the witch's side — lyrical, feminist, and very hard to stop reading at bedtime." },
  ],
  "History": [
    { t: "Sapiens", a: "Yuval Noah Harari", why: "How a middling ape came to run the planet. Every chapter rearranges something you thought was obvious." },
    { t: "The Silk Roads", a: "Peter Frankopan", why: "World history re-centred on the roads between East and West. Familiar events, completely new map." },
    { t: "SPQR", a: "Mary Beard", why: "A thousand years of Rome told with wit and zero stuffiness. History that reads like good conversation." },
    { t: "1491", a: "Charles C. Mann", why: "The Americas before Columbus were far more populous and engineered than school taught us. Genuinely eye-opening." },
  ],
  "Sci-Fi": [
    { t: "The Left Hand of Darkness", a: "Ursula K. Le Guin", why: "A lone envoy on a frozen planet where gender is fluid. Beautiful, strange, and still ahead of its time." },
    { t: "Stories of Your Life and Others", a: "Ted Chiang", why: "Short stories that are each a perfect thought experiment — including the one Arrival was based on." },
    { t: "Dune", a: "Frank Herbert", why: "Politics, religion and ecology on a desert planet. The world-building benchmark everything else is measured against." },
    { t: "Exhalation", a: "Ted Chiang", why: "Nine stories about free will, memory and time. Gentle on the surface, devastating underneath." },
  ],
  "Travel": [
    { t: "The Art of Travel", a: "Alain de Botton", why: "Why do we go anywhere at all? Read it before a trip and you'll notice twice as much when you get there." },
    { t: "In Patagonia", a: "Bruce Chatwin", why: "The travel book that reinvented the genre — fragments, eccentrics and a piece of giant sloth skin." },
    { t: "A Walk in the Woods", a: "Bill Bryson", why: "Two unfit friends attempt the Appalachian Trail. Very funny, and quietly moving about getting older." },
    { t: "The Old Ways", a: "Robert Macfarlane", why: "Walking ancient paths across Britain and beyond. Prose you can practically smell the rain in." },
  ],
  "Slow Living": [
    { t: "A Room of One's Own", a: "Virginia Woolf", why: "Short, sharp and still electric on independence, money and making things. A book to keep by the bed." },
    { t: "The Little Book of Hygge", a: "Meik Wiking", why: "The Danish art of cosiness, from the man who runs a happiness institute. Candles strongly implied." },
    { t: "Four Thousand Weeks", a: "Oliver Burkeman", why: "You will not get everything done, and that's the good news. The sanest book about time in years." },
    { t: "The Peregrine", a: "J. A. Baker", why: "A man watches hawks over an Essex winter. One of the most beautiful nature books ever written." },
  ],
  "Psychology": [
    { t: "Thinking, Fast and Slow", a: "Daniel Kahneman", why: "Your brain runs two systems, one quick and one lazy. After this you'll catch yourself being fooled, often." },
    { t: "Man's Search for Meaning", a: "Viktor E. Frankl", why: "Written from inside the camps, about why meaning keeps people alive. Small book, lifelong weight." },
    { t: "The Courage to Be Disliked", a: "Ichiro Kishimi & Fumitake Koga", why: "Adlerian psychology as a dialogue. Core idea: other people's opinions are not your assignment." },
    { t: "Stumbling on Happiness", a: "Daniel Gilbert", why: "Why we're so bad at predicting what will make us happy — funny, humane and full of party facts." },
  ],
  "Business": [
    { t: "Influence", a: "Robert B. Cialdini", why: "The six levers of persuasion, explained so well you'll spot them everywhere — including being used on you." },
    { t: "Zero to One", a: "Peter Thiel", why: "A slim book about building something genuinely new instead of copying what exists. Provocative in a useful way." },
    { t: "The Almanack of Naval Ravikant", a: "Eric Jorgenson (ed.)", why: "Short, dense notes on wealth and happiness. The rare book you can open at any page and get something." },
    { t: "Working Backwards", a: "Colin Bryar & Bill Carr", why: "How Amazon actually runs — mechanisms over slogans. Practical in a way most business books only pretend to be." },
  ],
  "Parenting": [
    { t: "The Whole-Brain Child", a: "Daniel J. Siegel & Tina Payne Bryson", why: "What's happening inside a small person's head, and what to do about it. Calm, concrete, kind." },
    { t: "How to Talk So Kids Will Listen", a: "Adele Faber & Elaine Mazlish", why: "The classic, for a reason: scripts that actually work at 7pm when everyone is tired." },
    { t: "The Read-Aloud Handbook", a: "Jim Trelease", why: "Why reading to children matters and exactly how to do it well. Give it to any new parent." },
    { t: "Simplicity Parenting", a: "Kim John Payne", why: "Less stuff, fewer activities, calmer kids. A gentle argument for doing less on purpose." },
  ],
  "Food & Cooking": [
    { t: "Salt, Fat, Acid, Heat", a: "Samin Nosrat", why: "Four elements, endlessly combined. The book that teaches you to cook without recipes." },
    { t: "The Food Lab", a: "J. Kenji López-Alt", why: "Home cooking tested like science, explained like a friend. Your eggs will never be the same." },
    { t: "An Everlasting Meal", a: "Tamar Adler", why: "Cooking as a way of paying attention. Beautiful writing about leftovers, of all things." },
    { t: "Consider the Oyster", a: "M. F. K. Fisher", why: "Food writing at its most elegant — short, sensuous, and quietly funny." },
  ],
  "Nature": [
    { t: "The Hidden Life of Trees", a: "Peter Wohlleben", why: "Trees talk, share and look after their young. You'll never walk through a forest the same way." },
    { t: "Braiding Sweetgrass", a: "Robin Wall Kimmerer", why: "Botany meets Indigenous wisdom. A book about gratitude that actually earns the word." },
    { t: "The Soul of an Octopus", a: "Sy Montgomery", why: "Getting to know one of the strangest minds on Earth. Wonder on every page." },
    { t: "Entangled Life", a: "Merlin Sheldrake", why: "Fungi run the world under our feet. Weird, rigorous and completely absorbing." },
  ],
  "Art & Design": [
    { t: "The Story of Art", a: "E. H. Gombrich", why: "The friendliest possible tour of 30,000 years of art. Still the one to start with." },
    { t: "Ways of Seeing", a: "John Berger", why: "Seven short essays that permanently change how you look at images — including advertising." },
    { t: "The Design of Everyday Things", a: "Don Norman", why: "Why doors confuse you and stoves lie. Once read, bad design becomes visible everywhere." },
    { t: "Steal Like an Artist", a: "Austin Kleon", why: "A tiny, generous manifesto on creativity. Perfect stocking-filler size, real substance inside." },
  ],
  "Mystery": [
    { t: "The Name of the Rose", a: "Umberto Eco", why: "A medieval monastery, a locked library, a string of murders. Erudite and gripping in equal measure." },
    { t: "And Then There Were None", a: "Agatha Christie", why: "Ten strangers, one island, no way off. The best-selling mystery ever, and it still works." },
    { t: "The Long Goodbye", a: "Raymond Chandler", why: "Philip Marlowe at his most world-weary. Come for the plot, stay for the sentences." },
    { t: "In the Woods", a: "Tana French", why: "A detective investigates a case that echoes his own childhood trauma. Literary and unputdownable." },
  ],
};

const INTERESTS = Object.keys(CATALOG);
const MAX_INTERESTS = 3;

/* Deterministic seed so the same person + interests always gets the same
 * booklet, but a different name reshuffles the picks. */
function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // MurmurHash3 finalizer: avalanche so similar names shuffle differently.
  h ^= h >>> 16; h = Math.imul(h, 2246822507);
  h ^= h >>> 13; h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}
function rng(seed) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* Validate form input. Returns {ok, errors:[...]} with friendly messages. */
function validate(input) {
  const errors = [];
  const name = (input.name || "").trim();
  const interests = (input.interests || []).filter((k) => INTERESTS.includes(k));
  if (!name) errors.push("Who is this booklet for? Add their name first.");
  if (name.length > 24) errors.push("That name is a bit long for the cover — 24 characters max.");
  if (!interests.length) errors.push("Pick at least one interest so we can match books to them.");
  if (interests.length > MAX_INTERESTS) errors.push("Pick up to 3 interests — three books, three threads.");
  if ((input.message || "").length > 240) errors.push("Your message is lovely but long — 240 characters max for the letter page.");
  return { ok: errors.length === 0, errors };
}

/* Pick 3 distinct books, spread across the chosen interests. */
function pickBooks(name, interests) {
  const rand = rng(seedFrom(name.trim().toLowerCase() + "|" + interests.join(",")));
  const pools = interests.map((k) => {
    const pool = CATALOG[k].map((b) => ({ ...b, tag: k }));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  });
  const out = [];
  let i = 0;
  while (out.length < 3 && pools.some((p) => p.length)) {
    const p = pools[i % pools.length];
    if (p.length) {
      const book = p.shift();
      if (!out.some((b) => b.t === book.t)) out.push(book);
    }
    i++;
  }
  return out;
}

/* Build the booklet data object from validated input. */
function buildBooklet(input) {
  const name = input.name.trim();
  const interests = input.interests.filter((k) => INTERESTS.includes(k)).slice(0, MAX_INTERESTS);
  const message = (input.message || "").trim() ||
    "Merry Christmas. May these three books keep you company through the quiet end of this year — and open the next one gently.";
  const from = (input.from || "").trim();
  const books = pickBooks(name, interests).map((b) => ({
    title: b.t,
    author: b.a,
    tag: b.tag,
    why: b.why,
    fit: `For ${name}, who loves ${b.tag.toLowerCase()} — this one was picked with you in mind.`,
  }));
  return { name, interests, message, from, books };
}

/* Share-link codec: booklet input <-> URL hash (base64url of UTF-8 JSON). */
function encodeShare(input) {
  const payload = JSON.stringify({
    n: input.name.trim(),
    i: input.interests,
    m: (input.message || "").trim(),
    f: (input.from || "").trim(),
  });
  const bytes = new TextEncoder().encode(payload);
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  const b64 = typeof btoa === "function"
    ? btoa(bin)
    : Buffer.from(bytes).toString("base64");
  return "#b=" + b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeShare(hash) {
  try {
    const m = /[#&]b=([A-Za-z0-9_-]+)/.exec(hash || "");
    if (!m) return null;
    let b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    let bytes;
    if (typeof atob === "function") {
      const bin = atob(b64);
      bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } else {
      bytes = new Uint8Array(Buffer.from(b64, "base64"));
    }
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || typeof obj.n !== "string" || !Array.isArray(obj.i)) return null;
    return {
      name: obj.n,
      interests: obj.i.filter((k) => INTERESTS.includes(k)),
      message: typeof obj.m === "string" ? obj.m : "",
      from: typeof obj.f === "string" ? obj.f : "",
    };
  } catch (e) {
    return null; // malformed link -> caller shows the friendly error state
  }
}

const api = { CATALOG, INTERESTS, MAX_INTERESTS, NEBIUS_CONFIG, validate, pickBooks, buildBooklet, encodeShare, decodeShare };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof window !== "undefined") window.Booklet = api;
