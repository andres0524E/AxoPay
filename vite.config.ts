import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function getSupabaseHost(): string {
  const raw = process.env.VITE_SUPABASE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).host;
    } catch {
      // fallback
    }
  }
  return 'izvcuwofnfxqookejxra.supabase.co';
}

function strictCspBuildPlugin(): Plugin {
  return {
    name: 'axopay-strict-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const sbHost = getSupabaseHost();
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self'",
        "img-src 'self' data: blob:",
        `connect-src 'self' https://${sbHost} wss://${sbHost}`,
        "manifest-src 'self'",
        "worker-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');

      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content: csp,
            },
            injectTo: 'head-prepend',
          },
        ],
      };
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), strictCspBuildPlugin()],
});
