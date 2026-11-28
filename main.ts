// Entry program for make.fun's makefun-x-reposts-02 bounty (Node 22, standard library only).
//
// The entry itself is six posts on X from @aegis_zhaoby, each quoting a different one of
// @makefunai's newest posts. This program's job is narrow: read POSTS.json from the
// repository root, check that it names a sane set of posts, and copy it byte for byte to
// the output directory, where the house reads it.
//
// The checks mirror the bounty's own rules so a bad list fails here instead of at the gate:
//   - 1 to 15 posts (the kit's limit);
//   - every address a well-formed https://x.com/<handle>/status/<digits> link
//     (twitter.com accepted, as X's share button may give either);
//   - no placeholder text left in any address;
//   - every post from one single account;
//   - none of them @makefunai's own posts;
//   - no post named twice.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand in for
// /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_POSTS = 15;
const POST_URL = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;

function fail(message: string): never {
  console.error(`POSTS.json rejected: ${message}`);
  process.exit(1);
}

const sourcePath = join(BOT_DIR, 'POSTS.json');
let raw: Buffer;
try {
  raw = readFileSync(sourcePath);
} catch (err) {
  fail(`could not read ${sourcePath}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw.toString('utf8'));
} catch (err) {
  fail(`not valid JSON: ${(err as Error).message}`);
}

if (typeof parsed !== 'object' || parsed === null || !Array.isArray((parsed as { posts?: unknown }).posts)) {
  fail('expected an object with a "posts" array');
}
const posts = (parsed as { posts: unknown[] }).posts;
if (posts.length === 0) fail('the posts list is empty');
if (posts.length > MAX_POSTS) fail(`${posts.length} posts named, at most ${MAX_POSTS} allowed`);

let account: string | null = null;
const seenIds = new Set<string>();
for (const entry of posts) {
  if (typeof entry !== 'string') fail(`every post must be a string address, got ${typeof entry}`);
  if (entry.includes('<') || entry.includes('>')) fail(`placeholder left in address: ${entry}`);
  const match = POST_URL.exec(entry);
  if (!match) fail(`not a well-formed X post address: ${entry}`);
  const handle = match[1].toLowerCase();
  const id = match[2];
  if (handle === 'makefunai') fail(`@makefunai's own post cannot be entered: ${entry}`);
  if (account === null) account = handle;
  else if (handle !== account) fail(`posts must all come from one account, found @${account} and @${handle}`);
  if (seenIds.has(id)) fail(`post named twice: ${entry}`);
  seenIds.add(id);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
const destPath = join(OUTPUT_DIR, 'POSTS.json');
writeFileSync(destPath, raw);

// The gate reads the copy, not the original, so prove the copy is the original:
// re-read what was written and compare digests before calling it done.
const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');
const sourceDigest = sha256(raw);
const writtenDigest = sha256(readFileSync(destPath));
if (writtenDigest !== sourceDigest) {
  fail(`written copy differs from source (source ${sourceDigest}, written ${writtenDigest})`);
}

console.log(`POSTS.json ok: ${posts.length} post(s) from @${account}, copied byte for byte to ${destPath}`);
console.log(`sha256 ${sourceDigest} (source and copy match)`);
for (const entry of posts) console.log(`  ${entry as string}`);
