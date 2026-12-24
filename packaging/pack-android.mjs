// Build a sideload APK. The phone starts a local host and shows EdgeLoop in its own window.
//
//   node packaging/pack-android.mjs
//
// Writes dist/EdgeLoop-Desktop-Android.apk

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SDK = process.env.ANDROID_HOME || path.join(os.homedir(), 'android-sdk');
const BUILD = path.join(SDK, 'build-tools', '34.0.0');
const ANDROID_JAR = path.join(SDK, 'platforms', 'android-34', 'android.jar');
const KEEP = [
    'index.html', 'sw.js', 'manifest.json', 'manifest-dev.json', 'CHANGELOG.md',
    'icon.svg', 'icon-dev.svg', 'icon-192.png', 'icon-512.png', 'icon-dev-192.png', 'icon-dev-512.png',
    'src', 'desktop'
];
const SKIP_NAME = new Set(['desktop-state.json', 'app-state.json']);

function run(cmd, args, cwd) {
    const result = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
    if (result.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`);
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

function main() {
    if (!fs.existsSync(path.join(BUILD, 'aapt2'))) throw new Error('Android build-tools 34 are missing.');
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'el-apk-'));
    const assets = path.join(stage, 'assets');
    const res = path.join(stage, 'res', 'mipmap-mdpi');
    fs.mkdirSync(assets, { recursive: true });
    fs.mkdirSync(res, { recursive: true });
    for (const name of KEEP) {
        const from = path.join(ROOT, name);
        if (fs.existsSync(from)) copyPath(from, path.join(assets, name));
    }
    fs.copyFileSync(path.join(ROOT, 'icon-192.png'), path.join(res, 'ic_launcher.png'));

    const compiled = path.join(stage, 'compiled');
    fs.mkdirSync(compiled, { recursive: true });
    run(path.join(BUILD, 'aapt2'), ['compile', '--dir', path.join(stage, 'res'), '-o', compiled]);
    const linked = path.join(stage, 'linked.apk');
    const flat = fs.readdirSync(compiled).map((name) => path.join(compiled, name));
    run(path.join(BUILD, 'aapt2'), [
        'link', '-o', linked, '-I', ANDROID_JAR,
        '--manifest', path.join(ROOT, 'packaging', 'android', 'AndroidManifest.xml'),
        '-A', assets,
        ...flat
    ]);

    const classes = path.join(stage, 'classes');
    fs.mkdirSync(classes, { recursive: true });
    const sources = [
        'MainActivity.java', 'HostService.java', 'DesktopHost.java'
    ].map((name) => path.join(ROOT, 'packaging', 'android', 'src', 'app', 'edgeloop', 'desktop', name));
    run('javac', ['-encoding', 'UTF-8', '-source', '17', '-target', '17', '-classpath', ANDROID_JAR, '-d', classes, ...sources]);
    const dex = path.join(stage, 'dex');
    fs.mkdirSync(dex, { recursive: true });
    run(path.join(BUILD, 'd8'), ['--min-api', '26', '--output', dex, ...walkClass(classes)]);

    const unsigned = path.join(stage, 'unsigned.apk');
    fs.copyFileSync(linked, unsigned);
    run('zip', ['-q', unsigned, 'classes.dex'], dex);

    const aligned = path.join(stage, 'aligned.apk');
    run(path.join(BUILD, 'zipalign'), ['-f', '4', unsigned, aligned]);

    const keystore = path.join(ROOT, 'packaging', 'android', 'debug.keystore');
    if (!fs.existsSync(keystore)) {
        run('keytool', [
            '-genkeypair', '-keystore', keystore, '-storepass', 'android', '-keypass', 'android',
            '-alias', 'edgeloop', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
            '-dname', 'CN=EdgeLoop Desktop'
        ]);
    }
    fs.mkdirSync(DIST, { recursive: true });
    const apk = path.join(DIST, 'EdgeLoop-Desktop-Android.apk');
    run(path.join(BUILD, 'apksigner'), [
        'sign', '--ks', keystore, '--ks-pass', 'pass:android', '--key-pass', 'pass:android',
        '--out', apk, aligned
    ]);
    fs.rmSync(stage, { recursive: true, force: true });
    const mb = (fs.statSync(apk).size / (1024 * 1024)).toFixed(1);
    console.log(`${apk}  ${mb} MB`);
}

function walkClass(dir) {
    const found = [];
    for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) found.push(...walkClass(full));
        else if (name.endsWith('.class')) found.push(full);
    }
    return found;
}

main();
