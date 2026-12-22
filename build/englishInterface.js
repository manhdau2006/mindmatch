// Build a lazy English route tree from the same components. Only source literals
// are localized; names, messages, free text and API payloads are never rewritten.
import { readFileSync } from 'node:fs';
const english = JSON.parse(readFileSync(new URL('../src/data/english.json', import.meta.url)));
const normalize = text => text.trim().replace(/\s+/g, ' ');

function translate(text) {
  const key = normalize(text);
  const translated = Object.hasOwn(english, key) ? english[key] : undefined;
  return translated === undefined ? text : text.replace(/\S[\s\S]*\S|\S/, () => translated);
}

export function englishInterface({ types: t }) {
  return { visitor: {
    StringLiteral(path) {
      const { node, parent } = path;
      if (parent.source === node || parent.callee?.type === 'Import') {
        // Auth, preferences and Firebase must remain singletons in both trees.
        if (node.value.startsWith('.') && !/\/context\/|\/(?:firebase|serverCopy)(?:\.js)?$|\.(?:css|json|svg|png)$/.test(node.value)) {
          node.value += '?english';
        }
        return;
      }
      if (parent.key === node) return;
      // These arrays contain persisted values, translated only at display time.
      const declaration = path.findParent(p => p.isVariableDeclarator());
      if (['LANGUAGE_OPTIONS', 'SUBJECT_OPTIONS', 'GOAL_OPTIONS'].includes(declaration?.node.id.name)) return;
      node.value = node.value === 'vi-VN' ? 'en-GB' : translate(node.value);
    },
    JSXText(path) {
      const text = path.node.value;
      const translation = translate(text);
      if (translation === text) return;
      const value = translation.trim().replace(/\s+/g, ' ');
      path.replaceWith(t.jsxExpressionContainer(t.stringLiteral(
        (/^[ \t]/.test(text) ? ' ' : '') + value + (/[ \t]$/.test(text) ? ' ' : '')
      )));
    },
    TemplateLiteral(path) {
      const { quasis, expressions } = path.node;
      const source = quasis.map((q, i) => q.value.cooked + (i < expressions.length ? `{${i}}` : '')).join('');
      const localized = translate(source);
      if (localized === source) return;
      const parts = localized.split(/\{(\d+)\}/);
      path.replaceWith(t.templateLiteral(
        parts.filter((_, i) => i % 2 === 0).map((part, i) =>
          t.templateElement({ cooked: part, raw: part.replace(/[`\\$]/g, '\\$&') }, i === (parts.length - 1) / 2)),
        parts.filter((_, i) => i % 2 === 1).map(index => expressions[Number(index)])
      ));
    },
  } };
}
