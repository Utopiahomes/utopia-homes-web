// Stoin upgrades (Ray, 2026-12-21): a package update should change nothing a visitor sees.
// (.github/stoin-upgrade/compare.mjs) `snapshot <dist> <out.json>` keeps every built page's words and links; `diff <a> <b>` lists the
// pages whose words or links differ. Asset file names carry content hashes that change on every
// update, so those are normalised; scripts and styles are not compared (the build checks them).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

function pages(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...pages(path));
    else if (name.endsWith('.html')) out.push(path);
  }
  return out;
}

const HASHED = /([/_-][\w.-]*?)[.-][A-Za-z0-9_-]{8,}(\.(?:js|css|mjs|woff2?|png|jpe?g|webp|avif|svg|gif|ico))/g;

function words(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function links(html) {
  const found = new Set();
  for (const match of html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
    found.add(match[1].replace(HASHED, '$1.HASH$2').replace(/\?v=[\w.-]+/, ''));
  }
  return [...found].sort();
}

const [mode, a, b] = process.argv.slice(2);
if (mode === 'snapshot') {
  const result = {};
  for (const path of pages(a)) {
    const html = readFileSync(path, 'utf8');
    result[relative(a, path).replaceAll('\\', '/')] = { words: words(html), links: links(html) };
  }
  writeFileSync(b, JSON.stringify(result));
  console.log(`${Object.keys(result).length} pages`);
} else if (mode === 'diff') {
  const before = JSON.parse(readFileSync(a, 'utf8'));
  const after = JSON.parse(readFileSync(b, 'utf8'));
  const changed = [];
  for (const page of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const x = before[page];
    const y = after[page];
    if (!x || !y) changed.push(`${page}: ${x ? 'gone' : 'new'}`);
    else if (x.words !== y.words) changed.push(`${page}: words`);
    else if (JSON.stringify(x.links) !== JSON.stringify(y.links)) changed.push(`${page}: links`);
  }
  console.log(changed.length ? changed.join('\n') : 'none');
} else if (mode === 'versions') {
  // Which packages moved between two lockfiles: "name old -> new", the first 25.
  const read = (path) => {
    const found = new Map();
    let inside = false;
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      if (/^\S/.test(line)) inside = line.startsWith('packages:');
      const match = inside && line.match(/^  '?(@?[^@'\s]+)@([^:'(\s]+)/);
      if (match) found.set(match[1], new Set([...(found.get(match[1]) || []), match[2]]));
    }
    return found;
  };
  // The site's own packages first (its package.json files), then how many others moved.
  const direct = new Set();
  for (const file of ['package.json', ...readdirSync('apps').map((app) => join('apps', app, 'package.json'))]) {
    try {
      const json = JSON.parse(readFileSync(file, 'utf8'));
      for (const name of Object.keys({ ...json.dependencies, ...json.devDependencies })) direct.add(name);
    } catch {
      // no package.json there
    }
  }
  const before = read(a);
  const after = read(b);
  const own = [];
  let others = 0;
  for (const name of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const x = [...(before.get(name) || [])].sort().join(', ');
    const y = [...(after.get(name) || [])].sort().join(', ');
    if (x === y) continue;
    if (direct.has(name)) own.push(`${name} ${x || '(new)'} -> ${y || '(gone)'}`);
    else others += 1;
  }
  console.log([...own, `${others} other packages they use moved too`].join('\n'));
} else {
  console.error('usage: stoin-upgrade-compare.mjs snapshot <dist> <out.json> | diff <a.json> <b.json> | versions <old-lock> <new-lock>');
  process.exit(2);
}
