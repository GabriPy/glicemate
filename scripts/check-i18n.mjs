#!/usr/bin/env node
/** Verifica che IT ed EN abbiano esattamente le stesse chiavi i18n. */
import fs from 'node:fs';

const files = {
  it: 'apps/web/src/i18n/locales/it.json',
  en: 'apps/web/src/i18n/locales/en.json',
};

const flatten = (value, prefix = '') =>
  Object.entries(value).flatMap(([key, child]) =>
    child && typeof child === 'object' && !Array.isArray(child)
      ? flatten(child, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );

const keys = Object.fromEntries(
  Object.entries(files).map(([locale, file]) => [
    locale,
    new Set(flatten(JSON.parse(fs.readFileSync(file, 'utf8')))),
  ]),
);

const onlyIt = [...keys.it].filter((key) => !keys.en.has(key));
const onlyEn = [...keys.en].filter((key) => !keys.it.has(key));

console.log(`IT: ${keys.it.size} chiavi, EN: ${keys.en.size} chiavi`);
if (onlyIt.length) console.error('Solo IT:', onlyIt.join(', '));
if (onlyEn.length) console.error('Solo EN:', onlyEn.join(', '));
if (onlyIt.length || onlyEn.length) process.exit(1);

console.log('Parità i18n OK');
