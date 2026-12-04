// Entry program for make.fun's boost-x-daily-20261204-0800 bounty (Node 22, standard library only).
//
// The entry is up to 4 posts by @postduluaja on X, each quoting a different post of @makefunai's pool. The house reads
// POSTS.json from the repository and the posts' counts from X; nothing this program writes is scored. It checks
// POSTS.json the way the gate reads it, so a malformed list fails here first instead of at the house:
//   - the file is {"posts": [...]}, 1 to 4 items as written;
//   - each item is an x.com / twitter.com status address with a digits-only id (www./mobile./ and /i/web/ accepted);
//   - no post is named twice (compared by id), none is @makefunai's own, all come from one account.
// The bounty's time window only warns (on stderr): a post's time comes from its snowflake id, and X's clock is the judge.
// It then writes the list, normalised, to the output dir. Same input, same bytes, every run.
//
// Outside the grader's container:  mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const OPENS = Date.parse('2026-12-04T08:00:00Z');
const CLOSES = Date.parse('2026-12-05T08:00:00Z');
const MAX_POSTS = 4;
const ENTRY_ACCOUNT = 'postduluaja'; // the X account POST_TEXT.md's drafts are written for (a mismatch only warns)
const TWITTER_EPOCH = 1288834974657n;

const STATUS_URL =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:([A-Za-z0-9_]{1,15})\/status|i\/web\/status)\/(\d+)(?:[/?#].*)?$/;

type Post = { url: string; handle: string | null; id: string };

function fail(msg: string): never {
  console.error(`POSTS.json: ${msg}`);
  process.exit(1);
}

function parsePost(item: unknown, i: number): Post {
  if (typeof item !== 'string') fail(`item ${i + 1} is not a string`);
  const m = STATUS_URL.exec(item.trim());
  if (!m) fail(`item ${i + 1} is not an x.com status address: ${item}`);
  return { url: item.trim(), handle: m[1] ?? null, id: m[2] };
}

function postTime(id: string): number {
  return Number((BigInt(id) >> 22n) + TWITTER_EPOCH);
}

let raw: string;
try {
  raw = readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`could not be read from ${BOT_DIR}: ${(err as Error).message}`);
}

let doc: unknown;
try {
  doc = JSON.parse(raw);
} catch (err) {
  fail(`is not JSON: ${(err as Error).message}`);
}

if (typeof doc !== 'object' || doc === null || !Array.isArray((doc as { posts?: unknown }).posts)) {
  fail('must be {"posts": [...]}');
}
const items = (doc as { posts: unknown[] }).posts;
if (items.length < 1 || items.length > MAX_POSTS) fail(`names ${items.length} posts; 1 to ${MAX_POSTS} allowed`);

const posts = items.map(parsePost);
const seen = new Set<string>();
const handles = new Set<string>();
for (const p of posts) {
  if (seen.has(p.id)) fail(`post ${p.id} is named twice`);
  seen.add(p.id);
  if (p.handle) {
    if (p.handle.toLowerCase() === 'makefunai') fail(`${p.url} is make.fun's own post, not ours`);
    handles.add(p.handle.toLowerCase());
  }
}
if (handles.size > 1) fail(`posts come from ${handles.size} accounts (${[...handles].join(', ')}); one allowed`);

const [only] = handles;
if (only !== undefined && only !== ENTRY_ACCOUNT) {
  console.error(`warning: posts are by @${only}, but this entry's drafts were written for @${ENTRY_ACCOUNT}`);
}

for (const p of posts) {
  const t = postTime(p.id);
  const when = new Date(t).toISOString();
  if (t < OPENS || t >= CLOSES) {
    console.error(`warning: ${p.url} was posted ${when}, outside the bounty window`);
  } else {
    console.error(`  ${p.id}  posted ${when}`);
  }
}

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, 'POSTS.json'), JSON.stringify({ posts: posts.map((p) => p.url) }, null, 2) + '\n');
console.log(`POSTS.json ok: ${posts.length} post(s)`);
