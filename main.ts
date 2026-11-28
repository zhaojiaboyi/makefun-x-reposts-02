// makefun-x-reposts-02 entry program (Node 22, standard library only).
//
// The entry is the posts themselves: seven quote posts on X, all from the one
// public account @aegis_zhaoby, each quoting a different one of make.fun's
// newest posts on x.com/makefunai, each carrying the @makefunai tag and the
// entry's play code in its own words. POSTS.json in this repository names
// them; the house reads their reposts, quotes and likes from X through
// FxTwitter's public read (2 points per repost and per quote, 1 per like).
//
// This program reads POSTS.json, checks it against the bounty's shape rules
// (a list of at most 15 addresses, every one a well-formed X status address,
// all from the same account, none repeated), copies it byte for byte to the
// output directory where the gate reads it, and prints a short summary.
// Nothing this program prints about the posts is scored.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR stand
// in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const POSTS_MAX = 15;

const postsPath = join(BOT_DIR, 'POSTS.json');

let parsed: unknown;
try {
  parsed = JSON.parse(readFileSync(postsPath, 'utf8'));
} catch (err) {
  console.error(`POSTS.json could not be read from ${BOT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}

const problems: string[] = [];

const postsField =
  parsed !== null && typeof parsed === 'object' ? (parsed as { posts?: unknown }).posts : undefined;
if (!Array.isArray(postsField)) {
  problems.push('POSTS.json is not an object with a "posts" array');
}
const rawPosts: unknown[] = Array.isArray(postsField) ? postsField : [];
const posts: string[] = [];
for (const entry of rawPosts) {
  if (typeof entry !== 'string') {
    problems.push(`posts entry is not a string: ${JSON.stringify(entry)}`);
  } else {
    posts.push(entry);
  }
}

if (posts.length === 0) {
  problems.push('POSTS.json names no posts');
}
if (posts.length > POSTS_MAX) {
  problems.push(`POSTS.json names ${posts.length} posts, more than the ${POSTS_MAX} allowed`);
}

// An address passes only in the exact shape X's Share button gives it:
// https://x.com/<handle>/status/<digits> (or the same on twitter.com), the
// handle 1-15 word characters, the id digits only, nothing before or after —
// no query string, no fragment, no trailing slash, no placeholder brackets.
const statusRe = /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;
const handles = new Set<string>();
const seenAddresses = new Set<string>();
const seenIds = new Set<string>();
for (const address of posts) {
  const match = statusRe.exec(address);
  if (match === null) {
    problems.push(`not a well-formed X status address: ${address}`);
    continue;
  }
  const handle = match[1].toLowerCase();
  const id = match[2];
  // A post by make.fun's own account is refused by the house.
  if (handle === 'makefunai') {
    problems.push(`post is by @makefunai itself: ${address}`);
  }
  handles.add(handle);
  if (seenAddresses.has(address)) {
    problems.push(`address named twice: ${address}`);
  }
  seenAddresses.add(address);
  // The same status id under either host is the same post named twice.
  if (seenIds.has(id)) {
    problems.push(`status id named twice: ${id}`);
  }
  seenIds.add(id);
}
if (handles.size > 1) {
  problems.push(`posts come from ${handles.size} accounts (${[...handles].join(', ')}), not one`);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`invalid: ${problem}`);
  process.exit(1);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
copyFileSync(postsPath, join(OUTPUT_DIR, 'POSTS.json'));

console.log(`POSTS.json: ${posts.length} post(s) from @${[...handles][0]}, all well-formed, none repeated`);
for (const address of posts) console.log(`  ${address}`);
console.log(`copied to ${join(OUTPUT_DIR, 'POSTS.json')}`);
