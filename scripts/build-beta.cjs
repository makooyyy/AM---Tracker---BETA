const fs = require('node:fs/promises');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist-beta');
const applicationFiles = [
  'app.js', 'changelog.js', 'features.js', 'launch.js', 'sync.js',
  'cover-art.css', 'design.css', 'graphite.css', 'halloween.css', 'launch.css',
  'redesign.css', 'styles.css', 'winter.css', 'index.html', 'manifest.json',
  'service-worker.js'
];

function replaceOnce(source, pattern, replacement, description) {
  if (!pattern.test(source)) throw new Error('BETA build could not locate ' + description);
  return source.replace(pattern, replacement);
}

async function update(file, change) {
  const target = path.join(output, file);
  await fs.writeFile(target, change(await fs.readFile(target, 'utf8')));
}

async function build() {
  await fs.mkdir(output, { recursive: true });

  await Promise.all(applicationFiles.map(file => fs.copyFile(path.join(root, file), path.join(output, file))));
  await Promise.all(['assets', 'icons'].map(directory =>
    fs.cp(path.join(root, directory), path.join(output, directory), { recursive: true })
  ));
  await Promise.all([
    fs.copyFile(path.join(__dirname, 'beta/runtime.js'), path.join(output, 'beta-runtime.js')),
    fs.copyFile(path.join(__dirname, 'beta/preview.css'), path.join(output, 'beta-preview.css')),
    fs.writeFile(path.join(output, 'firebase-config.js'), 'window.AM_FIREBASE_CONFIG = {};\n')
  ]);

  // Both GitHub Pages projects share an origin. Only the deployed copy is changed.
  const storage = /\b(?:window\.)?(localStorage|sessionStorage|indexedDB)(?=\s*\.\s*(?:getItem|setItem|removeItem|clear|key|length|open|deleteDatabase)\b)/g;
  await Promise.all(applicationFiles.filter(file => file.endsWith('.js') && file !== 'service-worker.js').map(file =>
    update(file, source => source.replace(storage, 'window.AMBetaStorage.$1'))
  ));

  await update('index.html', source => {
    let html = replaceOnce(source, /<title>[^<]+<\/title>/, '<title>AM - Tracker BETA</title>', 'the page title');
    html = replaceOnce(html, /<script src="launch\.js"><\/script>/,
      '<link rel="stylesheet" href="beta-preview.css" />\n<script src="beta-runtime.js"></script>\n$&', 'the launch script');
    return replaceOnce(html, /<body>/,
      '<body>\n  <aside class="am-beta-banner"><strong>BETA</strong> · Тестовая версия · <a href="https://makooyyy.github.io/AM-Tracker/">Основная версия</a></aside>',
      'the page body');
  });
  await update('manifest.json', source => {
    const manifest = JSON.parse(source);
    manifest.name = 'AM - Tracker BETA';
    manifest.short_name = 'AM Tracker BETA';
    manifest.id = './';
    return JSON.stringify(manifest, null, 2) + '\n';
  });
  await update('service-worker.js', source => {
    let worker = replaceOnce(source, /var CACHE_PREFIX = "[^"]+";/,
      'var CACHE_PREFIX = "am-tracker-beta-v";', 'the service worker cache prefix');
    worker = replaceOnce(worker, /var FIREBASE_CACHE = "[^"]+";/,
      'var FIREBASE_CACHE = "am-tracker-beta-firebase-sdk";', 'the Firebase cache name');
    worker = replaceOnce(worker, /var CORE_ASSETS = \[/,
      'var CORE_ASSETS = [\n  "./beta-runtime.js",\n  "./beta-preview.css",', 'the precache list');
    const number = process.env.GITHUB_RUN_NUMBER;
    const attempt = process.env.GITHUB_RUN_ATTEMPT;
    if (/^\d+$/.test(number || '') && /^\d+$/.test(attempt || '')) {
      worker = replaceOnce(worker, /var CACHE_NAME = CACHE_PREFIX \+ "\d+";/,
        'var CACHE_NAME = CACHE_PREFIX + "' + number + attempt.padStart(3, '0') + '";', 'the cache version');
    }
    return worker;
  });
}

build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
