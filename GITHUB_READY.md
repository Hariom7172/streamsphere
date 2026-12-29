# Private release procedure

[Hariom7172/streamsphere](https://github.com/Hariom7172/streamsphere) · main · [Launch record](LAUNCH_PROGRESS.md)

For discovery updates, exclude both local environment files and all provider CLI caches from the index. Verify the staged export with redaction enabled, run the bundle scanner, confirm the private owner and remote main, then push only the reviewed commit. Keep production blocked when testing preview URLs.

The owner authorized a private first commit and push. BeginProject is the only repository root. GitHub API confirmed the owner, private visibility, push access and an empty target. The publishing identity uses the owner's GitHub noreply address. Keep this project private. Neither an open-source license for the whole repository nor public redistribution is implied.

The first private release is [a790f42d305a8cd7a8d8814e9482bb5b2cbd7309](https://github.com/Hariom7172/streamsphere/commit/a790f42d305a8cd7a8d8814e9482bb5b2cbd7309). The redacted export scan found no leaks and [Actions run 52454297110](https://github.com/Hariom7172/streamsphere/actions/runs/52454297110) passed. Verify any subsequent head against the latest run.

## Candidate review

- Include both lockfiles, blank environment templates, original application sources, the generated silent catalog and posters, screenshots using synthetic data, tests and operating instructions. Exclude actual configuration, caches, Vite outputs, editor settings, local maintenance scripts, uploads, dumps, tokens and old scaffold artwork.
- The catalog comes from Backend/scripts/render-lessons.js and was approved by the owner. No third-party videos or music are in these assets. Optional YouTube results use external playback. Keep required notices for dependencies including icons, browser data, native binaries and transitive packages. License metadata review found primarily permissive licenses plus attribution and file-specific terms. Check the original packages and distribution obligations before any public release. The server package's ISC field applies to that package.
- Review git diff --cached --name-only and both package locks. Use a fresh export via git checkout-index --all --prefix into an ignored temporary directory. Run a dedicated Gitleaks scan on the exported bytes with full redaction. Do not display findings containing credentials. Re-scan after any staged change.
- CI uses contents read only, no persisted checkout credential, no provider secrets, temporary MongoDB, Ubuntu, both npm ci commands, tests, lint, build, artifact inspection and Chrome. Automatic production promotion is off in the supplied configuration. Check the [Actions runs](https://github.com/Hariom7172/streamsphere/actions) against the actual main SHA.
- Never force push. If a private repository is inaccessible, verify repository identity, user permissions and the workflow scope through official sign-in. For a local sandbox ownership mismatch, use a per-command trust override only for this verified project folder. Do not set wildcard trust.

Check actual publication with git rev-parse HEAD and git ls-remote origin refs/heads/main. Any change to repository visibility, payments or paid resources requires separate approval.
