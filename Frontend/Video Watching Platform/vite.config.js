import { defineConfig } from 'vite'
import { env } from 'node:process'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server: { proxy: { '/api': 'http://localhost:8000' } },
  plugins: [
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
