import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [
    svelte(),
    {
      name: 'crouton-faucet-dev',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const match = req.url.match(/^\/croutoncoin(?:\/(faucet|tracker))?\/?(?:\?.*)?$/);
          if (match) {
            const page = match[1] ? `${match[1]}/index.html` : 'index.html';
            const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
            req.url = `/croutoncoin/public/${page}${query}`;
            return next();
          }
          const asset = req.url.match(/^\/croutoncoin\/(main\.js|tracker\.js|style\.css)(\?.*)?$/);
          if (asset) req.url = `/croutoncoin/public/${asset[1]}${asset[2] || ''}`;
          next();
        });
      },
    },
  ],
  build: { minify: 'esbuild', sourcemap: false },
});
