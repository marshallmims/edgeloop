// Walk a folder on this computer and keep the videos and funscripts.
// The page never sees a path outside that folder. Matching is library.js.

import fs from 'node:fs';
import path from 'node:path';

const VIDEO_EXT = new Set(['mp4', 'm4v', 'webm', 'mkv', 'mov', 'ogv']);
const MAX_LIBRARY = 8000;
const SKIP_DIR = new Set(['node_modules', '.git', '$RECYCLE.BIN', 'System Volume Information']);

export function scanLibrary(dir, { max = MAX_LIBRARY } = {}) {
    const root = path.resolve(String(dir || ''));
    const files = [];
    const stack = [root];
    while (stack.length && files.length < max) {
        const current = stack.pop();
        let entries = [];
        try {
            entries = fs.readdirSync(current, { withFileTypes: true });
        } catch (e) {
            continue;
        }
        for (const entry of entries) {
            if (files.length >= max) break;
            if (entry.name.startsWith('.')) continue;
            const full = path.join(current, entry.name);
            if (entry.isDirectory()) {
                if (!SKIP_DIR.has(entry.name)) stack.push(full);
                continue;
            }
            if (!entry.isFile()) continue;
            const ext = path.extname(entry.name).slice(1).toLowerCase();
            if (ext !== 'funscript' && !VIDEO_EXT.has(ext)) continue;
            const rel = path.relative(root, full).replace(/\\/g, '/');
            files.push({
                id: rel,
                name: entry.name,
                path: rel,
                dir: path.posix.dirname(rel) === '.' ? '' : path.posix.dirname(rel),
                file: full
            });
        }
    }
    files.sort((a, b) => a.path.localeCompare(b.path));
    return { root, files };
}

export function fileInsideLibrary(library, id) {
    if (!library || !library.root) return null;
    const file = (library.files || []).find((item) => item.id === id);
    if (!file) return null;
    const rel = path.relative(library.root, file.file);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return null;
    return file;
}
