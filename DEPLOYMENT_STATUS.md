# StreamSphere deployment checkpoint

29 December 2026 · Staging verification in progress. Production access denied.

- Private GitHub main and free Render Singapore last verified at 6e658f41d45a7bde95bb19cb948ff46a4c894e34. Automatic deployment is off. Production deny rule confirmed active in Vercel Hobby.
- 69 local checks passed, including the built Chrome journey and cover image. Lint and artifact validation passed. Real local YouTube discovery and a silent embedded player worked. See [tests](TESTING.md).
- Actual discovery route is GET /api/v1/discovery/youtube?mix=1. Staging verifies the exact proxy secret before CORS. The local demo uses disposable data and cannot validate this guard.
- A replacement staging-only YouTube key has been issued with both Render ranges and API restrictions. Pending dashboard comparison, activation, old credential revocation and protected hosted acceptance. Keep secret files and profile data outside Git.
