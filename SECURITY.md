# Security and privacy notes

## Implemented
- HTTPS/secure-context requirement and direct top-level window requirement.
- Browser-native Web Crypto AES-GCM with 256-bit keys, fresh random 96-bit IV per encryption operation, 128-bit authentication tag, and authenticated format metadata.
- PBKDF2-HMAC-SHA-256 with 600,000 iterations and a random 128-bit salt. Derived keys are non-extractable and remain in app memory only while unlocked, rather than being copied to persistent storage. The passphrase is not persisted by this app.
- Mandatory passphrase of at least 14 characters. Strong randomly chosen words are recommended. No password reset or recovery service exists.
- Ciphertext-only localStorage, with serialized writes/verification and stale-tab checks. Cross-tab changes invalidate an unlocked view. Browser Web Locks are used where supported.
- Manual lock, five-minute inactivity lock (checked periodically), and background/page navigation lock. Ledger DOM and unlocked references are cleared on locking after any in-flight save completes. JavaScript cannot guarantee immediate OS memory erasure, and browser lifecycle behavior varies.
- Encrypted backup download and share, including user-selected Files/iCloud Drive destinations. Authenticated restore rejects incorrect passwords and altered ciphertext. Older unencrypted JSON backups can be imported explicitly and encrypted; CSV exports are deliberately plaintext with a warning.
- A restrictive HTML Content Security Policy, including self-hosted scripts and styles, no fetch/connect destinations, no external fonts, no analytics, no third-party scripts, and output escaping for user-supplied values. Meta CSP cannot provide all HTTP security headers, such as frame-ancestors; ordinary GitHub Pages does not provide per-project arbitrary response-header configuration.
- Local validation of imported records and explicit confirmation before replacing saved data. No bank or card-account credentials are needed.

## Boundaries
- GitHub Pages normally makes the app and code public. It does not provide individual website access restrictions. Other users on different devices/browser profiles create independent ledgers, not shared accounts or databases.
- Local encryption protects data at rest and encrypted backups against casual access; it does not protect an unlocked session, a compromised device/browser, malicious code delivered by a compromised hosting account, a weak passphrase, or all same-origin script threats. A dedicated hostname/origin with no unrelated untrusted content is strongly recommended. GitHub Pages projects under the same username are normally on the same origin despite different paths. Use an account passkey/MFA, protect your publishing branch and review code changes.
- Data does not leave the app via an application API or analytics; the hosting service may log ordinary page requests. Sharing/exporting is user-initiated, and the destination is chosen by the user. An unencrypted CSV is readable by anyone who obtains the file.
- Browser storage is not a guaranteed permanent archive. The app does not automatically sync or run scheduled iCloud backups. Encrypt and store backups regularly in a trusted location.
- The code has not undergone an external security audit or compliance certification. Test using sample data before relying on it; do not enter full payment card, bank account, SSN, password or other identity credentials.
