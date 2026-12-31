// Finalize the Pages artifact without changing the original public/ files.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
for (const entry of ['client', 'server', '_worker.js', '_routes.json', 'wrangler.json', 'wrangler.jsonc']) {
  assert(!existsSync(join(dist, entry)), 'Unexpected deployment artifact: ' + entry);
}
for (const file of ['_headers', '_redirects', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'ads.txt']) {
  assert.deepEqual(readFileSync(join(dist, file)), readFileSync(join('public', file)), file);
}

const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
assert.equal(urls.length, 78);
assert.equal(new Set(urls).size, 78);
// Sorted production <loc> values at 76e5bb2 plus /{th,en,zh}/regional-map/.
assert.equal(
  createHash('sha256').update([...urls].sort().join('\n')).digest('hex'),
  '43a7bc74dce3e4078f88071ec707b60b916a7d76600ad153ee8210b028fbb2e0',
  'Expected the 75 existing URLs plus the three localized maps'
);
for (const url of urls) {
  const { origin, pathname } = new URL(url);
  assert.equal(origin, 'https://visitmaekampong.com');
  assert(statSync(join(dist, pathname, 'index.html')).size > 0, pathname);
}

// These six published responses came from the former lossy prebuild hook.
// Preserve them verbatim and fail on any change to the other published images.
const images = JSON.parse(readFileSync('published-images/sha256.json', 'utf8'));
assert.equal(Object.keys(images).length, 44);
let copied = 0;
for (const [path, expected] of Object.entries(images)) {
  assert(/^(gallery|icons|nearby)\/[\w-]+\.(webp|jpg|png)$/.test(path), path);
  const output = join(dist, path);
  if (/^gallery\/mae-kampong-village-(1|4|13)(-800)?\.webp$/.test(path)) {
    copyFileSync(join('published-images', path), output);
    copied++;
  }
  assert.equal(createHash('sha256').update(readFileSync(output)).digest('hex'), expected, path);
}
assert.equal(copied, 6);
console.log('[pages] dist verified: 78 URLs, 44 published image hashes, 6 byte-for-byte copies');
