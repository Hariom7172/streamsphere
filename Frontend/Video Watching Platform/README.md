# StreamSphere web client

Use the [project setup](../../README.md) to install both packages, start the same-origin development proxy or try a disposable preview.

React Router handles page navigation. The client uses VITE_API_URL with the full /api/v1 path. Keep provider credentials on the server. Use npm run dev for development. Run npm test, npm run lint, npm run build and node test/check-dist.js before release.

The catalog holds 12 approved original animations and their posters. Backend/scripts/render-lessons.js is their source. The production build imports them as versioned assets.
