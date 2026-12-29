import { defineConfig, loadEnv } from 'vite'
import { cwd, env } from 'node:process'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server: { proxy: { '/api': 'http://localhost:8000' } },
  plugins: [
    {
      name: "same-origin-release-api",
      apply: "build",
      config(_, { mode }) {
        // A developer's .env may point to their own local API. Never ship it.
        const api = loadEnv(mode, cwd(), "VITE_API_URL").VITE_API_URL
        if (/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?:[:/]|$)/i.test(api)) {
          return { define: { "import.meta.env.VITE_API_URL": JSON.stringify("/api/v1") } }
        }
      },
    },
    {
      name: "social-preview-origin",
      transformIndexHtml: { order: "post", handler(html) {
        const host = env.VERCEL_URL
        if (!host || !/^[a-z0-9.-]+$/i.test(host)) return html
        return html.replace(/(property="og:image" content=")\//, "$1https://" + host + "/")
      } },
    },
    tailwindcss(),
  ],
})
