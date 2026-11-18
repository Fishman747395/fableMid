// Every import names a thing its module exports: node tools/imports-test.js
// The browser's modules cannot be run in Node (three.js, the DOM), so a wrong name there only shows as a broken page. This reads
// every module of client/, shared/ and tools/ and checks each `import { name } from './…'` against what that file exports,
// and that a module imported later, where it is needed (`import('./…')`: the old world, island.js loadMap), is there.
// (What the island's page fetches as it starts, and what never: tools/load-test.js.)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
const walk = d => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) {
      if (f.name !== 'node_modules') walk(p);
    } else if (f.name.endsWith('.js')) files.push(p);
  }
};
for (const d of ['client', 'shared', 'tools']) walk(path.join(ROOT, d));

const parsed = new Map();
const parse = f => {
  if (!parsed.has(f)) {
    try {
      parsed.set(f, espree.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }));
    } catch (e) {
      parsed.set(f, { error: e.message, body: [] });
    }
  }
  return parsed.get(f);
};
const exportsOf = (f, seen = new Set()) => {
  if (seen.has(f)) return new Set();
  seen.add(f);
  const out = new Set();
  for (const n of parse(f).body) {
    if (n.type === 'ExportNamedDeclaration') {
      if (n.declaration) {
        if (n.declaration.id) out.add(n.declaration.id.name);
        for (const d of n.declaration.declarations || []) if (d.id.type === 'Identifier') out.add(d.id.name);
      }
      for (const s of n.specifiers || []) out.add(s.exported.name);
    } else if (n.type === 'ExportDefaultDeclaration') out.add('default');
    else if (n.type === 'ExportAllDeclaration' && n.source.value.startsWith('.')) for (const x of exportsOf(path.resolve(path.dirname(f), n.source.value), seen)) out.add(x);
  }
  return out;
};

/** The addresses a module imports later, `import('./…')` (not a type in a comment: the code's own). */
const laterOf = ast => {
  const out = [];
  const walk = n => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'ImportExpression' && n.source.type === 'Literal' && String(n.source.value).startsWith('.')) out.push(n.source.value);
    for (const k in n) for (const v of [n[k]].flat()) if (v && typeof v === 'object') walk(v);
  };
  walk(ast);
  return out;
};

let fails = 0, checked = 0, later = 0;
for (const f of files) {
  const ast = parse(f);
  if (ast.error) {
    console.log(`  FAIL ${path.relative(ROOT, f)}: does not parse (${ast.error})`);
    fails++;
    continue;
  }
  for (const n of ast.body) {
    if ((n.type !== 'ImportDeclaration' && n.type !== 'ExportNamedDeclaration') || !n.source || !n.source.value.startsWith('.')) continue;
    const target = path.resolve(path.dirname(f), n.source.value);
    if (!fs.existsSync(target)) {
      console.log(`  FAIL ${path.relative(ROOT, f)}: ${n.source.value} does not exist`);
      fails++;
      continue;
    }
    if (!target.endsWith('.js')) continue;
    const ex = exportsOf(target);
    for (const s of n.specifiers || []) {
      const name = s.type === 'ImportSpecifier' ? s.imported.name : s.type === 'ImportDefaultSpecifier' ? 'default' : s.type === 'ExportSpecifier' ? s.local.name : null;
      if (!name) continue;
      checked++;
      if (!ex.has(name)) {
        console.log(`  FAIL ${path.relative(ROOT, f)}: ${n.source.value} has no export «${name}»`);
        fails++;
      }
    }
  }
}
for (const f of files) {
  const ast = parse(f);
  for (const to of ast.error ? [] : laterOf(ast)) {
    later++;
    if (fs.existsSync(path.resolve(path.dirname(f), to.replace(/[?#].*/, '')))) continue; // (a query names the module anew: the same file)
    console.log(`  FAIL ${path.relative(ROOT, f)}: import('${to}') does not exist`);
    fails++;
  }
}
console.log(fails ? `\n${fails} FAILED` : `  ok   ${checked} imports in ${files.length} files: every name is exported; ${later} imported later, each there\n\nall ok`);
process.exit(fails ? 1 : 0);
