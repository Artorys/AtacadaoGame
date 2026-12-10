'use strict';
const fs = require('fs');
const path = require('path');

const root = __dirname;
const origHtml = fs.readFileSync(path.join(root, 'original.html'), 'utf8');
const lines = origHtml.split(/\r?\n/);

// Extract exact asset declarations verbatim from original.html
const l10 = lines[9].replace(/let cur=null,mt=0;?\s*$/, '');
const l185 = lines[184].replace(/function sfxp[\s\S]*$/, '');

// VZ/VA vem de src/vz_assets.js: inclui as vozes r1/r2 da fase 2 (rádio nas paredes)
const vzAssets = fs.readFileSync(path.join(root, 'src', 'vz_assets.js'), 'utf8');
// P4S/P4C/P4M/P4VID vem de src/p4s_assets.js: sprites, cutscene em quadros, música e vídeo da fase 4
const p4sAssets = fs.readFileSync(path.join(root, 'src', 'p4s_assets.js'), 'utf8');
// P4F: frames da fase 4 (FPS)
const p4fAssets = fs.readFileSync(path.join(root, 'src', 'p4f_assets.js'), 'utf8');

for (const [name, chunk] of [['SRC/MU', l10], ['VZ/VA', vzAssets], ['SA', l185], ['P4S/P4C/P4M/P4VID', p4sAssets], ['P4F', p4fAssets]]) {
  if (!chunk || chunk.length < 50) {
    throw new Error('Failed to extract asset block: ' + name);
  }
}

const p2Assets = fs.readFileSync(path.join(root, 'src', 'p2_assets.js'), 'utf8');
const p1Assets = fs.readFileSync(path.join(root, 'src', 'p1_assets.js'), 'utf8');
// P3: animações de andar/correr da Fase 3 (walk3/run3) a partir das folhas novas
const p3Assets = fs.readFileSync(path.join(root, 'src', 'p3_assets.js'), 'utf8');

// Loja de músicas: embute os MP3 da pasta Assets para manter o index.html standalone
const audioAssets = [
  ['DEXTM', path.join(root, 'Assets', 'dexter-theme-8bit.mp3')],
  ['TWDM', path.join(root, 'Assets', 'twd-theme.mp3')]
].map(([name, file]) => 'const ' + name + '="data:audio/mpeg;base64,' + fs.readFileSync(file).toString('base64') + '";');

const assetsBlock = [l10, vzAssets, l185, p4sAssets, p2Assets, p1Assets, p3Assets, p4fAssets, ...audioAssets].join('\n');
const style = fs.readFileSync(path.join(root, 'src', 'style.css'), 'utf8');
const jsFiles = ['engine.js', 'phases12.js', 'phase3.js', 'phase4.js', 'shop.js', 'net.js', 'main.js'];
const scriptBlock = jsFiles.map(f => '// === ' + f + ' ===\n' + fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n\n');

const tpl = fs.readFileSync(path.join(root, 'src', 'index.template.html'), 'utf8');
const outHtml = tpl
  .replace('/* __STYLE__ */', () => style)
  .replace('/* __ASSETS__ */', () => assetsBlock)
  .replace('/* __SCRIPT__ */', () => scriptBlock);

fs.writeFileSync(path.join(root, 'index.html'), outHtml, 'utf8');

// Also write standalone JS check file to verify syntax with node --check
const tmpJs = path.join(root, 'src', '.bundle_check.js');
fs.writeFileSync(tmpJs, assetsBlock + '\n' + scriptBlock, 'utf8');
console.log('Built index.html (' + Math.round(outHtml.length / 1024 / 1024 * 100) / 100 + ' MB)');
