// @ts-nocheck
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const screensRoot = fileURLToPath(new URL('../src/screens/', import.meta.url));
const fileExtensions = new Set(['.js', '.jsx', '.ts', '.tsx']);
const rawControlPattern = /<\s*(?:TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback|Pressable|Button)\b/g;
const violations: string[] = [];

async function collectSourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async entry => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectSourceFiles(fullPath);
    return fileExtensions.has(path.extname(entry.name)) ? [fullPath] : [];
  }));
  return nested.flat();
}

for (const filePath of await collectSourceFiles(screensRoot)) {
  const source = await readFile(filePath, 'utf8');
  for (const match of source.matchAll(rawControlPattern)) {
    const line = source.slice(0, match.index).split('\n').length;
    violations.push(`${path.relative(path.dirname(screensRoot), filePath)}:${line}: use a component from src/components/ui`);
  }
}

if (violations.length) {
  console.error(`Raw button controls are not allowed in screens:\n${violations.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log('Button guard passed: screens use shared UI controls.');
}
