import fs from 'node:fs'; import { domainToASCII } from 'node:url';
const src = fs.readFileSync(process.argv[2], 'utf8').split('// ===END ICANN DOMAINS===')[0];
const rules = new Set();
for (let l of src.split('\n')) { l = l.trim().split(/\s/)[0]; if (!l || l.startsWith('//')) continue;
  const ex = l.startsWith('!'), body = ex ? l.slice(1) : l, wild = body.startsWith('*.'), core = wild ? body.slice(2) : body;
  const a = domainToASCII(core); if (!a || !/^[a-z0-9.-]+$/.test(a)) { console.error('skip', l); continue; }
  rules.add((ex ? '!' : '') + (wild ? '*.' : '') + a); }
const list = [...rules].sort();
const date = new Date().toISOString().slice(0, 10);
fs.writeFileSync(process.argv[3], `// Public Suffix List, ICANN section only (${list.length} rules, fetched ${date} from github.com/publicsuffix/list).\n// Data is (c) Mozilla Foundation contributors, MPL 2.0: https://publicsuffix.org/. Regenerate with test/build-psl.mjs.\nexport const PSL = ${JSON.stringify(list.join(' '))};\n`);
console.log(list.length);
