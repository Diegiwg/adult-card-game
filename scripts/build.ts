// Build estático: cards/*.yml -> data/challenges.generated.js
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const compatibility = require('../js/compatibility.js');

type CategoryDef = {
  name: string;
  slug: string;
  description: string;
  consent?: boolean;
  minPlayers?: number;
};

type CardDef = {
  id: string;
  text: string;
  minPlayers: number;
  contact: any;
  roles?: Record<string, string>;
  secret?: number | boolean;
};

type ModifierDef = {
  id: string;
  emoji: string;
  title: string;
  description: string;
};

function fail(message: string): never {
  console.error(`[build] ${message}`);
  process.exit(1);
}

const categoriesFile = readFileSync('cards/categories.yml', 'utf8');
const categoriesDoc = Bun.YAML.parse(categoriesFile) as { categories?: CategoryDef[] };
const categories = categoriesDoc?.categories;
if (!Array.isArray(categories) || categories.length === 0) fail('cards/categories.yml sem categorias');

const output: any[] = [];
const ids = new Set<string>();
let totalCards = 0;

for (const category of categories) {
  if (!category.slug || !category.name) fail('categoria sem nome/slug');
  const dir = join('cards', category.slug);
  let files: string[];
  try {
    files = readdirSync(dir).filter(f => f.endsWith('.yml')).sort();
  } catch {
    fail(`pasta da categoria não encontrada: ${dir}`);
  }
  if (files.length === 0) fail(`categoria vazia: ${category.slug}`);

  const cards: any[] = [];
  files.forEach((file, idx) => {
    const expectedName = `${String(idx + 1).padStart(3, '0')}.yml`;
    if (file !== expectedName) fail(`${dir}: arquivo fora de sequência (${file}, esperado ${expectedName})`);
    const card = Bun.YAML.parse(readFileSync(join(dir, file), 'utf8')) as CardDef;
    if (!card || typeof card !== 'object') fail(`${dir}/${file}: YAML inválido`);
    if (typeof card.id !== 'string' || !card.id) fail(`${dir}/${file}: id ausente`);
    if (ids.has(card.id)) fail(`${dir}/${file}: id duplicado ${card.id}`);
    ids.add(card.id);
    if (typeof card.text !== 'string' || !card.text.trim()) fail(`${dir}/${file}: text ausente`);
    if (/^\s*\[[^\]]+\]/.test(card.text)) {
      fail(`${dir}/${file}: tag de sistema no início do text (ex.: [1 jogador]); remova a tag e use o campo estruturado`);
    }
    if (!Number.isInteger(card.minPlayers) || card.minPlayers < 2 || card.minPlayers > 10) {
      fail(`${dir}/${file}: minPlayers fora de 2..10`);
    }
    if (!('contact' in card)) fail(`${dir}/${file}: contact ausente`);
    const rawRequires: any = { minPlayers: card.minPlayers, contact: card.contact };
    if (card.roles !== undefined) rawRequires.roles = card.roles;
    const info = compatibility.cardInfo({ text: card.text, requires: rawRequires });
    if (info.placeholderCount > card.minPlayers) {
      fail(`${dir}/${file}: usa {p${info.placeholderCount}} mas minPlayers=${card.minPlayers}`);
    }
    const ruleErrors = compatibility.validateContactRule(card.contact, info);
    if (ruleErrors.length) fail(`${dir}/${file}: contact inválido: ${ruleErrors.join('; ')}`);
    const roleErrors = compatibility.validateRoles(card.roles, info);
    if (roleErrors.length) fail(`${dir}/${file}: roles inválido: ${roleErrors.join('; ')}`);
    if (card.secret !== undefined) {
      const secretRole = card.secret === true ? 1 : Number(card.secret);
      if (!Number.isInteger(secretRole) || secretRole < 1 || secretRole > info.placeholderCount) {
        fail(`${dir}/${file}: secret inválido (precisa apontar para um placeholder existente)`);
      }
      rawRequires.secret = secretRole;
    }
    cards.push({
      id: card.id,
      text: card.text,
      requires: rawRequires
    });
  });

  const generatedCategory: any = {
    name: category.name,
    description: category.description,
    cards
  };
  if (category.consent) generatedCategory.consent = true;
  if (category.minPlayers !== undefined) generatedCategory.minPlayers = category.minPlayers;
  output.push(generatedCategory);
  totalCards += cards.length;
}

const header = [
  '// ARQUIVO GERADO por scripts/build.ts a partir de cards/**/*.yml.',
  '// Não edite manualmente: rode `bun run build`.',
  ''
].join('\n');
const modifiersDoc = Bun.YAML.parse(readFileSync('cards/round-modifiers.yml', 'utf8')) as { modifiers?: ModifierDef[] };
const modifiers = modifiersDoc?.modifiers;
if (!Array.isArray(modifiers) || modifiers.length < 2) fail('cards/round-modifiers.yml precisa de pelo menos 2 modificadores');
const modifierIds = new Set<string>();
const normalizedModifiers = modifiers.map((mod, idx) => {
  if (!mod || typeof mod !== 'object') fail(`modificador #${idx + 1} inválido`);
  if (!mod.id || modifierIds.has(mod.id)) fail(`modificador com id ausente/duplicado: ${mod?.id}`);
  modifierIds.add(mod.id);
  if (!mod.emoji || !mod.title || !mod.description) fail(`modificador ${mod.id} incompleto`);
  return { id: mod.id, emoji: mod.emoji, title: mod.title, description: mod.description };
});

writeFileSync(
  'data/challenges.generated.js',
  `${header}window.challenges = ${JSON.stringify(output, null, 2)};\nwindow.roundModifiers = ${JSON.stringify(normalizedModifiers, null, 2)};\n`
);

// Cache busting estável: os assets mudam de URL quando qualquer fonte muda.
const indexFile = readFileSync('index.html', 'utf8');
const normalizedIndex = indexFile
  .replace(/\?v=(?:__BUILD__|[a-f0-9]+)/g, '?v=__BUILD__')
  .replace(/(<meta name="app-version" content=")(?:__BUILD__|[a-f0-9]+)(")/, '$1__BUILD__$2');
const hash = createHash('sha256');
hash.update('index.html').update(normalizedIndex);
for (const file of [
  'css/style.css',
  'js/app.js',
  'js/compatibility.js',
  'js/modal.js',
  'js/storage.js',
  'js/pwa.js',
  'js/sounds.js',
  'data/challenges.generated.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'assets/fonts/atkinson-hyperlegible-400-latin.woff2',
  'assets/fonts/atkinson-hyperlegible-400-latin-ext.woff2',
  'assets/fonts/atkinson-hyperlegible-700-latin.woff2',
  'assets/fonts/atkinson-hyperlegible-700-latin-ext.woff2',
  'assets/fonts/press-start-2p-400-latin.woff2',
  'assets/fonts/press-start-2p-400-latin-ext.woff2'
]) {
  hash.update(file).update(readFileSync(file));
}
const manifestSource = readFileSync('manifest.webmanifest', 'utf8');
hash.update('manifest.webmanifest').update(manifestSource.replace(/\?v=(?:__BUILD__|[a-f0-9]+)/g, '?v=__BUILD__'));
const version = hash.digest('hex').slice(0, 12);

const nextIndex = indexFile
  .replace(/\?v=(?:__BUILD__|[a-f0-9]+)/g, `?v=${version}`)
  .replace(/(<meta name="app-version" content=")(?:__BUILD__|[a-f0-9]+)(")/, `$1${version}$2`);
if (nextIndex !== indexFile) writeFileSync('index.html', nextIndex);

const nextManifest = manifestSource.replace(/\?v=(?:__BUILD__|[a-f0-9]+)/g, `?v=${version}`);
if (nextManifest !== manifestSource) writeFileSync('manifest.webmanifest', nextManifest);

const precache = [
  './',
  './index.html',
  `./manifest.webmanifest?v=${version}`,
  `./css/style.css?v=${version}`,
  `./favicon.svg?v=${version}`,
  `./icons/icon-192.png?v=${version}`,
  `./icons/icon-512.png?v=${version}`,
  `./icons/icon-maskable-512.png?v=${version}`,
  `./icons/apple-touch-icon.png?v=${version}`,
  './assets/fonts/atkinson-hyperlegible-400-latin.woff2',
  './assets/fonts/atkinson-hyperlegible-400-latin-ext.woff2',
  './assets/fonts/atkinson-hyperlegible-700-latin.woff2',
  './assets/fonts/atkinson-hyperlegible-700-latin-ext.woff2',
  './assets/fonts/press-start-2p-400-latin.woff2',
  './assets/fonts/press-start-2p-400-latin-ext.woff2',
  `./js/storage.js?v=${version}`,
  `./js/compatibility.js?v=${version}`,
  `./js/modal.js?v=${version}`,
  `./js/app.js?v=${version}`,
  `./js/sounds.js?v=${version}`,
  `./js/pwa.js?v=${version}`,
  `./data/challenges.generated.js?v=${version}`
];
const swFile = readFileSync('sw.js', 'utf8');
const nextSw = swFile
  .replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`)
  .replace(/const PRECACHE = \[[\s\S]*?\];/, `const PRECACHE = ${JSON.stringify(precache, null, 2)};`);
writeFileSync('sw.js', nextSw);

console.log(`[build] ${categories.length} categorias, ${totalCards} cartas -> data/challenges.generated.js (v=${version})`);
