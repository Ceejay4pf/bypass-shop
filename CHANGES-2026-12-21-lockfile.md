# 21 December 2026: clean install fixed
- package-lock.json was missing qrcode-generator, so `npm ci` failed. Lock file updated. No app code changed.
- Checked: npm ci, npm test (78 pass), npm run build (with placeholder Supabase keys).
