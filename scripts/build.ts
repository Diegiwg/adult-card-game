// Build estático: cards/*.yml -> data/challenges.generated.js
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
    if (!Number.isInteger(card.minPlayers) || card.minPlayers < 2 || card.minPlayers > 10) {
      fail(`${dir}/${file}: minPlayers fora de 2..10`);
    }
    if (!('contact' in card)) fail(`${dir}/${file}: contact ausente`);
    const info = compatibility.cardInfo({ text: card.text, requires: { minPlayers: card.minPlayers, contact: card.contact } });
    if (info.placeholderCount > card.minPlayers) {
      fail(`${dir}/${file}: usa {p${info.placeholderCount}} mas minPlayers=${card.minPlayers}`);
    }
    const ruleErrors = compatibility.validateContactRule(card.contact, info);
    if (ruleErrors.length) fail(`${dir}/${file}: contact inválido: ${ruleErrors.join('; ')}`);
    cards.push({
      id: card.id,
      text: card.text,
      requires: { minPlayers: card.minPlayers, contact: card.contact }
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
writeFileSync('data/challenges.generated.js', `${header}window.challenges = ${JSON.stringify(output, null, 2)};\n`);
console.log(`[build] ${categories.length} categorias, ${totalCards} cartas -> data/challenges.generated.js`);
