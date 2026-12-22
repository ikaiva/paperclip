// The three surfaces ship as independent static directories.
const { readFileSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const source = readFileSync(resolve(__dirname, 'companion.svg'), 'utf8').replace(/\r\n/g, '\n');
for (const directory of ['landing/assets', 'web/assets', 'Naukri_Automation/naukri-extension']) {
  const path = resolve(__dirname, '../..', directory, 'companion.svg');
  if (process.argv.includes('--check')) {
    if (readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== source) {
      throw new Error('Outdated companion in ' + directory);
    }
  } else {
    writeFileSync(path, source);
  }
}
