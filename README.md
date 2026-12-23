# Monthly Balance — private local-first finance tracker (v2)

A mobile-friendly static application for income/paychecks, monthly and biweekly spending, fuel, categories, and credit-card offers. Uses standard system fonts and automatic light/dark appearance. No sample user ledger is included.

## Deploy to GitHub Pages

1. Extract the ZIP. Create a dedicated GitHub repository named `monthly-balance`.
2. Copy all extracted files, including `.nojekyll`, into the root of that repository. Never commit a financial backup or exported CSV.
3. From the extracted repository folder:

   ```sh
   git init
   git add .
   git commit -m "Add encrypted Monthly Balance app"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/monthly-balance.git
   git push -u origin main
   ```

4. Open repository Settings → Pages. Choose Deploy from a branch, `main`, and `/ (root)`. Enable Enforce HTTPS when available. Open the resulting `https://YOUR-USERNAME.github.io/monthly-balance/` URL.
5. Open the app directly in Safari on your iPhone. Tap Share → Add to Home Screen → Add (enable Open as Web App if prompted).
6. On first open, create a new strong passphrase. For better protection, use four or more randomly chosen words, at least 14 characters, and keep it in a trusted password manager. Do not reuse financial or email account passwords.
7. Enter a test expense, lock the app, unlock it and verify the transaction. Export a test backup and verify restoration before using real records.

No npm install, development server, API, database, Apple Developer account, or App Store review is needed for the GitHub Pages version. The site source/interface is public under normal GitHub Pages hosting. Private repository hosting availability depends on your GitHub plan, and a private repository does not automatically make the Pages site private.

## Backup to your device or iCloud Drive

Open **More → Back up & restore**.
- **Save backup to Files / iCloud:** uses the native OS sharing panel when file sharing is available. Choose Save to Files, then On My iPhone or iCloud Drive.
- **Download encrypted backup:** downloads a JSON file containing encrypted ciphertext. Safari's download setting determines its location. To change it, use Settings → Apps → Safari → Downloads → On My iPhone or iCloud Drive.
- **Restore backup:** choose the encrypted backup file and enter its original passphrase. Restoration replaces the existing ledger after confirmation. On a fresh device, select Restore encrypted backup on the welcome screen. Save your passphrase separately from the backup and test restore.
- **Export unencrypted CSV:** optional convenience report; an explicit warning is shown. Never commit it to GitHub or share it publicly.

Backups contain all saved transactions and offers. They are manually initiated; the web app cannot automatically write to iCloud, sync with other devices, or guarantee where the OS saves a file. Browser data can be cleared or evicted, so keep regular encrypted backups. If the home-screen app uses a separate browser storage area, restore a backup into the home-screen app. Internet access is needed to reliably reopen the app; offline reopening is not implemented in this release.

## Updating from the original release

If v1 is on a different website or browser, export its old JSON backup from More. That file is unencrypted; keep it private. Create a vault on the new site, then import it through Restore backup. The v2 app encrypts the restored records before writing them. Remove the old unencrypted file or storage only after verifying the encrypted copy and a restorable backup.

If v1 used the same browser origin, the app offers to encrypt the older local ledger on initial setup. It removes the known old plaintext localStorage key after the encrypted write succeeds. Copies of old backups, browser backups, or other devices are not automatically erased.

## Security model

See SECURITY.md for the implemented controls and limitations. This is a tested first release, not an independently audited/certified financial product.

## Version control

The ZIP contains only source code, assets, and documentation. No real financial data, developer credentials, third-party analytics, or service secrets are included.
