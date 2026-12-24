import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanLibrary, fileInsideLibrary } from './library-scan.mjs';

describe('library scan', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el-lib-'));
    fs.writeFileSync(path.join(dir, 'Scene.mp4'), 'video');
    fs.writeFileSync(path.join(dir, 'Scene.funscript'), '{"actions":[]}');
    fs.writeFileSync(path.join(dir, 'Scene.v0.funscript'), '{"actions":[]}');
    fs.writeFileSync(path.join(dir, 'notes.txt'), 'nope');
    after(() => fs.rmSync(dir, { recursive: true, force: true }));

    it('keeps videos and scripts, and leaves other files out', () => {
        const found = scanLibrary(dir);
        assert.deepEqual(found.files.map((file) => file.name).sort(), [
            'Scene.funscript',
            'Scene.mp4',
            'Scene.v0.funscript'
        ]);
        const script = found.files.find((file) => file.name === 'Scene.funscript');
        assert.equal(fileInsideLibrary(found, script.id).name, 'Scene.funscript');
        assert.equal(fileInsideLibrary(found, '../notes.txt'), null);
    });
});
