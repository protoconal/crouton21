import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

await mkdir(new URL('./dist/', import.meta.url), { recursive: true });
await build({
  entryPoints: [
    fileURLToPath(new URL('./public/main.js', import.meta.url)),
    fileURLToPath(new URL('./public/tracker.js', import.meta.url)),
    fileURLToPath(new URL('./public/style.css', import.meta.url)),
  ],
  outdir: fileURLToPath(new URL('./dist/', import.meta.url)),
  bundle: true,
  minify: true,
  sourcemap: false,
});
for (const page of ['index.html', 'faucet/index.html', 'tracker/index.html']) {
  const destination = new URL(`./dist/${page}`, import.meta.url);
  await mkdir(new URL('.', destination), { recursive: true });
  await copyFile(new URL(`./public/${page}`, import.meta.url), destination);
}
