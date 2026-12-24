// List a share with the Samba `smbclient` program, when this machine has it.
// Linux has it from the samba-client package. Windows and Android do not,
// unless someone installed it. The password is written to a file the command
// reads, not placed on the command line where other programs can see it.
//
// Commands go in on stdin, one line at a time. A share name is never joined
// into a single `-c` string, because smbclient splits that string on `;`.

import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseSmbListing } from '../src/js/desktop/smb-list.js';
import { safeSharePath } from '../src/js/desktop/smb-path.js';

export function smbclientAvailable() {
    return new Promise((resolve) => {
        const child = spawn('smbclient', ['-V'], { stdio: 'ignore' });
        child.on('error', () => resolve(false));
        child.on('close', (code) => resolve(code === 0));
    });
}

function quote(value) {
    const text = String(value);
    if (/[\r\n"]/.test(text)) {
        const error = new Error('That share name cannot be used.');
        error.code = 'SMB_FAILED';
        throw error;
    }
    return `"${text}"`;
}

function checkedLocation(location) {
    const pathCheck = safeSharePath(location.path || '');
    if (!pathCheck.ok) {
        const error = new Error(pathCheck.error);
        error.code = 'SMB_FAILED';
        throw error;
    }
    if (/[\r\n";]/.test(String(location.host || '')) || /[\r\n";]/.test(String(location.share || ''))) {
        const error = new Error('That share address cannot be used.');
        error.code = 'SMB_FAILED';
        throw error;
    }
    return { ...location, path: pathCheck.path };
}

async function runSmb(location, commands) {
    const available = await smbclientAvailable();
    if (!available) {
        const error = new Error('This computer has no smbclient. On Linux that is the samba client. Windows and Android need a later build that talks to the share itself.');
        error.code = 'NO_SMBCLIENT';
        throw error;
    }
    const safe = checkedLocation(location);
    const dir = await mkdtemp(path.join(tmpdir(), 'edgeloop-smb-'));
    const auth = path.join(dir, 'auth');
    const username = safe.username || 'guest';
    const password = safe.password || '';
    try {
        await writeFile(auth, `username = ${username}\npassword = ${password}\n`, { mode: 0o600 });
        const args = [`//${safe.host}/${safe.share}`, '-A', auth];
        if (!safe.username) args.push('-N');
        const script = commands.concat(['quit']).join('\n') + '\n';
        const { code, stdout, stderr } = await spawnText('smbclient', args, script);
        if (code !== 0) {
            const detail = (stderr || stdout || '').replace(password, '').trim();
            const error = new Error(detail || 'The share could not be listed.');
            error.code = 'SMB_FAILED';
            throw error;
        }
        return stdout;
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}

function spawnText(cmd, args, input) {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
        const out = [];
        const err = [];
        child.stdout.on('data', (chunk) => out.push(chunk));
        child.stderr.on('data', (chunk) => err.push(chunk));
        child.on('error', reject);
        child.on('close', (code) => {
            resolve({
                code,
                stdout: Buffer.concat(out).toString('utf8'),
                stderr: Buffer.concat(err).toString('utf8')
            });
        });
        child.stdin.end(input);
    });
}

export async function listShare(location) {
    const safe = checkedLocation(location);
    const commands = safe.path ? [`cd ${quote(safe.path)}`, 'ls'] : ['ls'];
    const text = await runSmb(safe, commands);
    return parseSmbListing(text);
}

// Copy one file off the share into destPath. The caller picks destPath.
export async function fetchShareFile(location, destPath) {
    const safe = checkedLocation(location);
    if (!safe.path) {
        const error = new Error('Name the file on the share.');
        error.code = 'SMB_FAILED';
        throw error;
    }
    const dest = path.resolve(String(destPath || ''));
    if (!dest || /[\r\n"]/.test(dest)) {
        const error = new Error('That download path cannot be used.');
        error.code = 'SMB_FAILED';
        throw error;
    }
    await runSmb(safe, [`get ${quote(safe.path)} ${quote(dest)}`]);
}
