import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';

function pngSize(path: string) {
  const buf = readFileSync(path);
  expect(buf.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('PWA instalável no celular', () => {
  test('manifest válido com start_url, standalone e ícones 192/512/maskable', () => {
    const manifest = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
    expect(manifest.name).toBe('Desafios & Perguntas');
    expect(manifest.short_name).toBe('Desafios');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#FFF7F2');
    expect(manifest.background_color).toBe('#FFF7F2');

    const icons = manifest.icons as any[];
    const sizes = new Set<string>();
    for (const icon of icons) {
      const file = icon.src.split('?')[0];
      expect(existsSync(file)).toBe(true);
      const actual = pngSize(file);
      expect(`${actual.width}x${actual.height}`).toBe(icon.sizes);
      expect(icon.type).toBe('image/png');
      sizes.add(icon.purpose);
    }
    expect(sizes.has('any')).toBe(true);
    expect(sizes.has('maskable')).toBe(true);
    expect(icons.some(i => i.sizes === '192x192')).toBe(true);
    expect(icons.some(i => i.sizes === '512x512')).toBe(true);
  });

  test('index.html inclui manifest, apple mobile web app, ícone e registro do PWA', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('manifest.webmanifest?v=');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('apple-touch-icon');
    expect(html).toContain('mobile-web-app-capable');
    expect(html).toContain('name="theme-color"');
    expect(html).toContain('id="btn-install-pwa"');
    expect(html).toContain('id="pwa-install-footer"');
    // botão de instalação fica no rodapé da tela inicial, não na barra superior
    expect(html.indexOf('id="btn-install-pwa"')).toBeGreaterThan(html.indexOf('id="screen-register"'));
    expect(html.indexOf('id="btn-install-pwa"')).toBeLessThan(html.indexOf('id="screen-categories"'));
    expect(html.indexOf('id="btn-install-pwa"')).toBeGreaterThan(html.indexOf('id="register-hint"'));
    expect(html).toContain('não baixa APK nem vem de loja de apps');
    expect(html).toContain('acesso sem internet');
    expect(html).toContain('js/pwa.js?v=');
    expect(html).toContain('name="app-version"');
    expect(html).not.toContain('__BUILD__');
  });

  test('service worker versionado e com precache completo do app shell', () => {
    const sw = readFileSync('sw.js', 'utf8');
    const html = readFileSync('index.html', 'utf8');
    const versionMatch = sw.match(/const VERSION = '([a-f0-9]+)';/);
    expect(versionMatch).not.toBeNull();
    const version = versionMatch![1];
    const metaVersion = html.match(/<meta name="app-version" content="([a-f0-9]+)" \/>/);
    expect(metaVersion).not.toBeNull();
    expect(metaVersion![1]).toBe(version);
    expect(sw).not.toContain('__BUILD__');
    expect(sw).not.toContain('__PRECACHE__');

    const precacheMatch = sw.match(/const PRECACHE = (\[[\s\S]*?\]);/);
    expect(precacheMatch).not.toBeNull();
    const precache = JSON.parse(precacheMatch![1]) as string[];
    expect(precache).toContain('./');
    expect(precache).toContain(`./manifest.webmanifest?v=${version}`);
    expect(precache).toContain(`./css/style.css?v=${version}`);
    expect(precache).toContain(`./data/challenges.generated.js?v=${version}`);
    expect(precache).toContain(`./js/pwa.js?v=${version}`);
    expect(precache).toContain(`./js/sounds.js?v=${version}`);
    expect(precache).toContain(`./icons/icon-192.png?v=${version}`);
    expect(precache).toContain(`./icons/icon-512.png?v=${version}`);
    for (const url of precache) {
      const file = url.replace(/^\.\//, '').split('?')[0];
      if (!file) continue;
      expect(existsSync(file)).toBe(true);
    }

    expect(sw).toContain("self.addEventListener('install'");
    expect(sw).toContain("self.addEventListener('activate'");
    expect(sw).toContain("self.addEventListener('fetch'");
    expect(sw).toContain("request.mode === 'navigate'");
  });

  test('pwa.js registra o service worker versionado e controla o botão de instalar', () => {
    const pwa = readFileSync('js/pwa.js', 'utf8');
    expect(pwa).toContain('beforeinstallprompt');
    expect(pwa).toContain('appinstalled');
    expect(pwa).toContain('navigator.serviceWorker.register');
    expect(pwa).toContain('updateViaCache');
    expect(pwa).toContain('scope:');
  });

  test('fontes hospedadas localmente e precached para funcionar offline', () => {
    const html = readFileSync('index.html', 'utf8');
    const css = readFileSync('css/style.css', 'utf8');
    const sw = readFileSync('sw.js', 'utf8');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
    expect(css).not.toContain('fonts.googleapis.com');
    expect(css).toContain("url('../assets/fonts/atkinson-hyperlegible-400-latin.woff2')");
    expect(css).toContain("url('../assets/fonts/press-start-2p-400-latin.woff2')");
    const precacheMatch = sw.match(/const PRECACHE = (\[[\s\S]*?\]);/);
    expect(precacheMatch).not.toBeNull();
    const precache = JSON.parse(precacheMatch![1]) as string[];
    const fontEntries = precache.filter(url => url.includes('assets/fonts/'));
    expect(fontEntries.length).toBeGreaterThanOrEqual(6);
    for (const url of fontEntries) {
      const file = url.replace(/^\.\//, '').split('?')[0];
      expect(existsSync(file)).toBe(true);
      expect(readFileSync(file).subarray(0, 4).toString()).toBe('wOF2');
    }
  });
});
