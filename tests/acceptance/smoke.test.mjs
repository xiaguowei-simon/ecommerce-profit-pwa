import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');

test('dist/index.html exists and uses relative asset paths for GitHub Pages subpath support', () => {
  const indexPath = path.join(distDir, 'index.html');
  assert.ok(fs.existsSync(indexPath), 'dist/index.html should exist');
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.match(html, /viewport-fit=cover/i, 'viewport-fit=cover meta should exist');
  assert.match(html, /manifest\.webmanifest/i, 'manifest link should exist');
  // Ensure no hardcoded root-absolute /assets/ links break subpath hosting
  assert.doesNotMatch(html, /(src|href)="\/assets\//i, 'assets should not use root-absolute /assets/ paths');
});

test('PWA manifest, service worker, and icon assets are present and valid', () => {
  const manifestPath = path.join(distDir, 'manifest.webmanifest');
  assert.ok(fs.existsSync(manifestPath), 'dist/manifest.webmanifest should exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  const swPath = path.join(distDir, 'sw.js');
  assert.ok(fs.existsSync(swPath), 'dist/sw.js should exist');
  const swText = fs.readFileSync(swPath, 'utf8');
  assert.match(swText, /caches\.open/);

  assert.ok(fs.existsSync(path.join(distDir, 'icons/icon-192.png')), '192px PNG icon should exist');
  assert.ok(fs.existsSync(path.join(distDir, 'icons/icon-512.png')), '512px PNG icon should exist');
  assert.ok(fs.existsSync(path.join(distDir, 'icons/icon-192.svg')), 'SVG icon should exist');
});
