# Monthly Balance — private local-first finance tracker (v4)

A mobile-friendly static application for income/paychecks, monthly and biweekly spending, fuel, categories, and credit-card offers. Uses iPhone-inspired grouped cards, native system fonts and automatic light/dark appearance, with the TM monogram icon. No sample user ledger is included.

## Update an existing GitHub Pages installation (recommended)

1. Open the **existing** app and export an encrypted backup from **More → Back up & restore**. Keep the recovery passphrase in a password manager.
2. Extract this ZIP into the same repository and same folder where your existing app lives. Overwrite the source files; do not move the site, rename the repository, remove the home-screen app, or clear Safari/app storage.
3. Commit and push the updated files:

   ```sh
   git add .
   git commit -m "Add dashboard Face ID and category-specific expense details"
   git push
   ```

4. After GitHub Pages finishes deploying, reopen/refresh the **same URL**, then unlock your ledger as before. Costco and Indian groceries records are automatically moved into the single Groceries category without changing amounts or stored merchant names.
5. The new TM icon may take time to refresh on the iPhone home screen. Do not delete and reinstall the app unless you have first saved and verified an encrypted backup.

## Enable Face ID / passkey

**First-time setup:** create and securely save a recovery passphrase. The app immediately offers optional Face ID / passkey enrollment without asking you to enter it a second time. Tap **Create passkey**, follow the device prompt, then **Confirm and enable**. You can skip and enable it later.

**Existing ledger:** unlock with your recovery passphrase, then tap **Enable Face ID** on the Overview screen (or use More → Privacy & security). Verify your recovery passphrase and follow the two passkey prompts.

When enabled, the lock screen prioritizes **Unlock with Face ID / passkey**. To use the password instead, select **Use recovery passphrase instead**. Your recovery passphrase remains necessary for backup restoration and recovery.

A modern secure browser and a passkey provider supporting the WebAuthn PRF extension are required. Device verification can use Face ID or another verification method (such as the device passcode). If the provider does not support encrypted passkey unlocking, continue with your recovery passphrase. The encrypted passkey wrapper is stored only in this browser/app and is not included in backups. Re-enroll after restoring to a fresh storage area or moving to another device. Do not lose your recovery passphrase.

## Expense entry

- Select any expense category in Overview, then **+ Expense**. The corresponding category is preselected.
- Each built-in category has one relevant optional selector. Groceries shows stores, Fuel shows stations and keeps optional gallons/odometer, Utilities shows bills and services, and Amazon shows purchase types instead of another merchant selector. Select **Other / custom** when you need to type a specific detail.
- Other categories have corresponding choices such as restaurant types, housing payments, insurance policies, car expenses, shopping types, medical expenses, subscriptions, travel expenses and miscellaneous expenses.
- Custom categories have a simple optional description field. Changing a category resets the detail picker to prevent a stale choice from being saved with the wrong category.
- Existing records retain their descriptions, merchant names, categories and amounts (apart from the preexisting consolidation of Costco and Indian grocery categories). Groceries, Utilities and Amazon filtered activity show totals by detail.

## Deploy to GitHub Pages (new installation only)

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

See SECURITY.md for the implemented controls and limitations. This is a tested release, not an independently audited/certified financial product. Automated logic tests use synthetic records, a simulated DOM and a simulated passkey provider. Actual iPhone Face ID enrollment and rendering have to be verified on the target device.

## Version control

The ZIP contains only source code, assets, and documentation. No real financial data, developer credentials, third-party analytics, or service secrets are included.
