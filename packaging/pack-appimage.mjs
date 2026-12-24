// Build a Linux AppImage. Node is inside it. Nothing else needs to be installed.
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

async function nodeVersion() {
    const index = await fetch('https://nodejs.org/dist/index.json').then((r) => r.json());
    const found = index.find((item) => item.lts && String(item.version).startsWith('v22.'));
    if (!found) throw new Error('No Node 22 LTS build was listed.');
    return found.version;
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
    const version = await nodeVersion();
    fs.mkdirSync(CACHE, { recursive: true });
    fs.mkdirSync(DIST, { recursive: true });
    const archive = path.join(CACHE, `node-${version}-linux-x64.tar.xz`);
    await download(`https://nodejs.org/dist/${version}/node-${version}-linux-x64.tar.xz`, archive);

    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'el-appimage-'));
    const appDir = path.join(stage, 'EdgeLoop.AppDir');
    const share = path.join(appDir, 'usr', 'share', 'edgeloop');
    fs.mkdirSync(path.join(appDir, 'usr', 'bin'), { recursive: true });
    fs.mkdirSync(share, { recursive: true });
    for (const name of KEEP) {
        const from = path.join(ROOT, name);
        if (fs.existsSync(from)) copyPath(from, path.join(share, name));
    }

    const unpackedRoot = path.join(stage, 'node-linux');
    fs.mkdirSync(unpackedRoot, { recursive: true });
    run('tar', ['-xJf', archive, '-C', unpackedRoot]);
    const unpacked = fs.readdirSync(unpackedRoot).find((name) => name.startsWith('node-'));
    fs.copyFileSync(path.join(unpackedRoot, unpacked, 'bin', 'node'), path.join(appDir, 'usr', 'bin', 'node'));
    fs.chmodSync(path.join(appDir, 'usr', 'bin', 'node'), 0o755);

    fs.writeFileSync(path.join(appDir, 'AppRun'), `#!/bin/sh
HERE="$(dirname "$(readlink -f "$0")")"
cd "$HERE/usr/share/edgeloop" || exit 1
exec "$HERE/usr/bin/node" desktop/host.mjs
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
