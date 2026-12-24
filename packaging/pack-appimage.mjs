// Build a Linux AppImage. The window is the app. It does not open a terminal or the browser.
//
//   node packaging/pack-appimage.mjs
//
// Writes dist/EdgeLoop-Desktop-Linux-x86_64.AppImage

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const CACHE = path.join(os.tmpdir(), 'edgeloop-node-cache');
const KEEP = [
    'index.html', 'sw.js', 'manifest.json', 'manifest-dev.json', 'CHANGELOG.md', 'LICENSE',
    'icon.svg', 'icon-dev.svg', 'icon-512.png', 'icon-dev-512.png', 'src', 'desktop'
];
const SKIP_NAME = new Set(['desktop-state.json', 'app-state.json']);

function run(cmd, args, cwd, env) {
    const result = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: env || process.env });
    if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`);
}

async function electronVersion() {
    const release = await fetch('https://api.github.com/repos/electron/electron/releases/latest', {
        headers: { 'User-Agent': 'edgeloop-desktop-pack' }
    }).then((r) => r.json());
    if (!release.tag_name) throw new Error('No Electron release was listed.');
    return String(release.tag_name).replace(/^v/, '');
}

async function download(url, dest) {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) return;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Download failed ${response.status}: ${url}`);
    fs.writeFileSync(dest, Buffer.from(await response.arrayBuffer()));
}

function copyPath(from, to) {
    const stat = fs.statSync(from);
    if (stat.isDirectory()) {
        fs.mkdirSync(to, { recursive: true });
        for (const name of fs.readdirSync(from)) {
            if (SKIP_NAME.has(name)) continue;
            copyPath(path.join(from, name), path.join(to, name));
        }
        return;
    }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
}

async function main() {
    const version = await electronVersion();
    fs.mkdirSync(CACHE, { recursive: true });
    fs.mkdirSync(DIST, { recursive: true });
    const archive = path.join(CACHE, `electron-v${version}-linux-x64.zip`);
    await download(`https://github.com/electron/electron/releases/download/v${version}/electron-v${version}-linux-x64.zip`, archive);

    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'el-appimage-'));
    const appDir = path.join(stage, 'EdgeLoop.AppDir');
    fs.mkdirSync(appDir, { recursive: true });
    run('unzip', ['-q', archive, '-d', appDir]);
    const appFiles = path.join(appDir, 'resources', 'app');
    fs.mkdirSync(appFiles, { recursive: true });
    for (const name of KEEP) {
        const from = path.join(ROOT, name);
        if (fs.existsSync(from)) copyPath(from, path.join(appFiles, name));
    }
    fs.writeFileSync(path.join(appFiles, 'package.json'), JSON.stringify({
        name: 'edgeloop-desktop',
        version: '2.0.0',
        private: true,
        type: 'module',
        main: 'desktop/electron-main.mjs'
    }, null, 2));

    fs.writeFileSync(path.join(appDir, 'AppRun'), `#!/bin/sh
HERE="$(dirname "$(readlink -f "$0")")"
cd "$HERE" || exit 1
exec "$HERE/electron" --no-sandbox
`);
    fs.chmodSync(path.join(appDir, 'AppRun'), 0o755);
    fs.writeFileSync(path.join(appDir, 'edgeloop.desktop'), `[Desktop Entry]
Name=EdgeLoop Desktop
Exec=AppRun
Icon=edgeloop
Type=Application
Categories=AudioVideo;
`);
    fs.copyFileSync(path.join(ROOT, 'icon-512.png'), path.join(appDir, 'edgeloop.png'));

    const tool = process.env.APPIMAGETOOL || '/tmp/pack-tools/appimagetool';
    if (!fs.existsSync(tool)) throw new Error('appimagetool is missing.');
    const out = path.join(DIST, 'EdgeLoop-Desktop-Linux-x86_64.AppImage');
    if (fs.existsSync(out)) fs.rmSync(out);
    run(tool, [appDir, out], stage, { ...process.env, ARCH: 'x86_64', APPIMAGE_EXTRACT_AND_RUN: '1' });
    fs.chmodSync(out, 0o755);
    fs.rmSync(stage, { recursive: true, force: true });
    const mb = (fs.statSync(out).size / (1024 * 1024)).toFixed(1);
    console.log(`${out}  ${mb} MB`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
