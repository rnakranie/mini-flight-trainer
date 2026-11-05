// Bundles src/ into one self-contained index.html (no server or internet needed to run it).
const es = require('esbuild'), fs = require('fs');
fs.mkdirSync('dist', { recursive: true });
es.buildSync({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', outfile: 'dist/bundle.js', target: 'chrome100' });
const js = fs.readFileSync('dist/bundle.js', 'utf8').replace(/<\/script/g, '<\\/script');
const out = fs.readFileSync('src/page.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
fs.writeFileSync('index.html', out);
console.log('Wrote index.html (' + (out.length / 1e6).toFixed(2) + ' MB)');
