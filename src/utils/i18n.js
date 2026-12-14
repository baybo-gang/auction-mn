import { mn } from '../i18n/mn';
import { en } from '../i18n/en';

export const translations = { mn, en };

function getValueByPath(language, path) {
  return path.split('.').reduce((current, key) => current?.[key], translations[language]);
}

const MOJIBAKE_PATTERN = /(?:Ã.|Â.|Ð.|Ñ.|Ò.|Ó.|â.)/;

function decodeLatin1Utf8(value) {
  if (!value || [...value].some(char => char.charCodeAt(0) > 255)) {
    return value;
  }

  const encoded = Array.from(value, char => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join('');
  return decodeURIComponent(encoded);
}

function repairText(value) {
  if (typeof value !== 'string' || !MOJIBAKE_PATTERN.test(value)) {
    return value;
  }

  let repaired = value;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const next = decodeLatin1Utf8(repaired);
      if (!next || next === repaired) {
        break;
      }
      repaired = next;
    } catch (error) {
      break;
    }
  }

  return repaired;
}

export function translate(language, key, params) {
  const value = repairText(getValueByPath(language, key));

  if (typeof value === 'function') {
    return value(params || {});
  }

  if (typeof value !== 'string') {
    return key;
  }

  return value.replace(/\{(\w+)\}/g, (_, token) => `${params?.[token] ?? ''}`);
}
