# Source Manifest — appleEdu V1.0 Stable

Source snapshot audited on 15 October 2026.

- Backend PHP files (excluding `vendor`): 195
- Frontend TypeScript/TSX files (excluding `node_modules` and `dist`): 82
- Database migrations (including tenant migrations): 47
- Backend feature test files: 10

Dependency directories (`vendor`, `node_modules`) and generated frontend output (`dist`) are not part of the release source. Docker builds install dependencies from the lockfiles. Backend tests remain in the source package for validation but are excluded from the production backend image.
