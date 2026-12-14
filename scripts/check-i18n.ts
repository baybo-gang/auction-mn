// JavaScript syntax kept intentionally so Node can run this .ts file without a build step.
const fs = require('node:fs');
const path = require('node:path');
const parser = require('@babel/parser');

const root = process.cwd();
const errors = [];
const approvedBrandTerms = ['uMongolia', 'QPay', 'BYL', 'QR', 'Auction.mn'];
const decorativeJsxText = new Set([':', '·', '#', '/100', '/100 ·', 'MNG', 'auction.mn', '->']);

function walk(node: any, visit: (node: any) => void) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach(child => walk(child, visit));
  visit(node);
  for (const value of Object.values(node)) {
    if (value && typeof value === 'object') walk(value, visit);
  }
}

function collectFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry: { name: string; isDirectory(): boolean }) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectFiles(fullPath);
    return /\.(js|jsx|ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

const mongolianFile = path.join(root, 'src/i18n/mn.ts');
if (!fs.existsSync(mongolianFile)) {
  errors.push('src/i18n/mn.ts олдсонгүй.');
} else {
  const source = fs.readFileSync(mongolianFile, 'utf8');
  const ast = parser.parse(source, { sourceType: 'module', plugins: ['typescript'] });
  let dictionary = null;
  walk(ast, node => {
    if (node.type === 'VariableDeclarator' && node.id?.name === 'mn') dictionary = node.init;
  });
  if (!dictionary) errors.push('mn.ts дотор mn толь олдсонгүй.');

  function walkValues(node: any) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walkValues);
    if (node.type === 'ObjectProperty') return walkValues(node.value);
    if (node.type === 'StringLiteral') {
      const value = node.value;
      if (!value.trim()) errors.push(`Хоосон орчуулга: мөр ${node.loc?.start.line || '?'}`);
      if (value !== value.trim()) errors.push(`Эхлэл/төгсгөлийн зайтай утга: мөр ${node.loc?.start.line || '?'}`);
      if (/ {2,}/.test(value)) errors.push(`Давхар зайтай утга: мөр ${node.loc?.start.line || '?'}`);
      if (/\b(TODO|XXX|TBD)\b/i.test(value)) errors.push(`Түр placeholder: мөр ${node.loc?.start.line || '?'}`);
      const displayText = value.replace(/\{\w+\}/g, '').replace(/https?:\/\/\S+/g, '');
      const withoutBrands = approvedBrandTerms.reduce((text, brand) => text.replaceAll(brand, ''), displayText);
      if (/[A-Za-z]/.test(withoutBrands)) {
        errors.push(`Монгол орчуулгад латин үсэг байна: “${value}” (мөр ${node.loc?.start.line || '?'})`);
      }
      return;
    }
    for (const value of Object.values(node)) if (value && typeof value === 'object') walkValues(value);
  }
  walkValues(dictionary);
}

for (const file of [...collectFiles(path.join(root, 'src')), path.join(root, 'App.js')]) {
  if (!fs.existsSync(file)) continue;
  const source = fs.readFileSync(file, 'utf8');
  let ast;
  try {
    ast = parser.parse(source, { sourceType: 'unambiguous', plugins: ['jsx', 'typescript', 'decorators-legacy'] });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    errors.push(`JSX шалгалтын parser алдаа ${path.relative(root, file)}: ${message}`);
    continue;
  }
  walk(ast, node => {
    const textProps = new Set(['label', 'title', 'subtitle', 'placeholder', 'accessibilityLabel', 'accessibilityHint', 'helperText', 'errorText', 'description', 'hint']);
    if (node.type === 'JSXAttribute' && textProps.has(node.name?.name)) {
      if (node.value?.type === 'StringLiteral') {
        const value = node.value.value;
        const isInputExample = node.name.name === 'placeholder' && (!value.trim() || /^\d[\d,]*$/.test(value) || /^\*+$/.test(value) || /^[\w.+-]+@[\w.-]+$/.test(value));
        if (!isInputExample) errors.push(`JSX атрибут дахь шууд текст: ${path.relative(root, file)}:${node.loc.start.line} ${node.name.name}="${value}"`);
      }
      if (node.value?.type === 'JSXExpressionContainer' && node.value.expression?.type === 'StringLiteral') {
        errors.push(`JSX атрибутын expression дахь шууд текст: ${path.relative(root, file)}:${node.loc.start.line} ${node.name.name}="${node.value.expression.value}"`);
      }
    }
    if (node.type === 'JSXElement') {
      for (const child of node.children || []) {
        if (child.type === 'JSXExpressionContainer' && child.expression?.type === 'StringLiteral' && !decorativeJsxText.has(child.expression.value.trim())) {
          errors.push(`JSX child expression дахь шууд текст: ${path.relative(root, file)}:${child.loc.start.line} “${child.expression.value}”`);
        }
      }
    }
  });
}

if (errors.length) {
  console.error(`i18n шалгалт ${errors.length} алдаатай дууслаа:`);
  errors.slice(0, 100).forEach(error => console.error(`- ${error}`));
  if (errors.length > 100) console.error(`… ${errors.length - 100} нэмэлт алдаа`);
  process.exit(1);
}

console.log('i18n шалгалт амжилттай.');
