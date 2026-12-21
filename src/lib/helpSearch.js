import { articles, categories } from '../data/helpContent.js';

function fold(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
}

export function normalizeHelp(value) {
  return fold(value).trim().replace(/\s+/g,' ');
}

// Keep source offsets so decomposed accents stay attached to the marked letters.
export function matchRanges(text, query) {
  const terms = normalizeHelp(query).split(' ').filter(Boolean);
  if (!terms.length) return [];
  const offsets = [];
  let folded = '';
  for (const { 0: cluster, index } of text.matchAll(/\P{M}\p{M}*/gu)) {
    const letters = fold(cluster);
    folded += letters;
    for (let i = 0; i < letters.length; i++) offsets.push([index, index + cluster.length]);
  }
  const ranges = [];
  for (const term of new Set(terms)) {
    let at = folded.indexOf(term);
    while (at !== -1) {
      ranges.push([offsets[at][0], offsets[at + term.length - 1][1]]);
      at = folded.indexOf(term, at + 1);
    }
  }
  const merged = [];
  for (const [start, end] of ranges.sort((a,b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

const index = articles.map(article => ({
  article,
  fields: [article.question, article.keywords, categories.find(c => c.id === article.category).title, article.answer].map(normalizeHelp),
}));

export function searchHelp(input, category = '') {
  const phrase = normalizeHelp(input);
  const terms = phrase.split(' ');
  const results = [];
  for (const { article, fields } of index) {
    if (category && article.category !== category) continue;
    if (!terms.every(term => fields.some(field => field.includes(term)))) continue;
    const match = fields.findIndex(field => field.includes(phrase));
    const score = !phrase ? 0 : (fields[0] === phrase ? 100 : match < 0 ? 0 : 10 * (4 - match))
      + terms.filter(term => fields[0].includes(term)).length;
    results.push({ article, score });
  }
  return results.sort((a,b) => b.score - a.score).map(result => result.article);
}
