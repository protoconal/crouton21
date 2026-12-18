import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

execFileSync(npm, ['--prefix', 'croutoncoin', 'run', 'build'], {
  cwd: root,
  stdio: 'inherit',
});

rmSync(new URL('./dist', import.meta.url), { recursive: true, force: true });
execFileSync(process.execPath, [fileURLToPath(new URL('./node_modules/vite/bin/vite.js', import.meta.url)), 'build'], {
  cwd: root,
  stdio: 'inherit',
});

for (const path of ['favi', 'crouton.ico', 'crouton.png', 'crouton.webp']) {
  cpSync(new URL(`./${path}`, import.meta.url), new URL(`./dist/${path}`, import.meta.url), {
    recursive: true,
  });
}

mkdirSync(new URL('./dist/thecrustremembers', import.meta.url), { recursive: true });
cpSync(new URL('./dist/index.html', import.meta.url), new URL('./dist/thecrustremembers/index.html', import.meta.url));
cpSync(new URL('./croutoncoin/dist', import.meta.url), new URL('./dist/croutoncoin', import.meta.url), {
  recursive: true,
});
