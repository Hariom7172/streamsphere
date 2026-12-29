#!/usr/bin/env bash
# Execute from BeginProject. No local environment files are included.
set -euo pipefail
root="$(pwd)"
scratch="$(mktemp -d -t streamsphere-linux-XXXXXXXX)"
echo "Temporary verification directory $scratch"
cd "$scratch"
runtime=node-v26.5.0-linux-x64
curl -fsS --max-time 120 "https://nodejs.org/dist/v26.5.0/$runtime.tar.xz" -o "$runtime.tar.xz"
curl -fsS --max-time 40 'https://nodejs.org/dist/v26.5.0/SHASUMS256.txt' -o checksums
grep "  $runtime.tar.xz$" checksums | sha256sum -c -
tar -xf "$runtime.tar.xz"
export PATH="$scratch/$runtime/bin:/usr/bin:/bin"
node --version
client='Frontend/Video Watching Platform'
mkdir -p Backend "$client/public"
cp -R "$root"/Backend/{src,test,sandbox,test-models.js,package.json,package-lock.json} Backend/
cp -R "$root/$client"/{src,test,catalog,index.html,eslint.config.js,vite.config.js,package.json,package-lock.json} "$client/"
cp "$root/$client"/public/{mark.svg,theme.js} "$client/public/"
cd Backend
npm ci --no-audit --no-fund
node -e 'const b = require("bcrypt"); if (!b.compareSync("fixture", b.hashSync("fixture",4))) process.exit(1); console.log("Linux bcrypt successful")'
node --input-type=module -e 'import {app} from "./src/app.js"; console.log("Linux Express import",Boolean(app))'
cd "../$client"
npm ci --no-audit --no-fund
npm test
npm run lint
VITE_API_URL=/api/v1 npm run build
node test/check-dist.js
