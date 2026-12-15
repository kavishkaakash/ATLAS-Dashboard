# ATLAS · Device sync

## GitHub Pages deployment

1. Back up any existing workspace privately before updating.
2. Extract the ZIP. Upload the extracted contents to your GitHub repository on main. Preserve the docs folder so GitHub shows docs/index.html. No build step or dependency installation is needed.
3. In Settings → Pages choose Deploy from a branch, main and /docs, then Save. Open the URL shown by GitHub after deployment. The app works locally without credentials.
4. To enable sync, follow the one-time setup below. Run the included SQL only in your own Supabase project. Never commit account details or backups. A public repository exposes all source files, including those outside docs.

## Before updating
Download a JSON backup from Data & backup on each device that has data. Keep it private. This version reads the same local database as the previous ATLAS Dashboard package. Opening a different site or switching from a downloaded file to GitHub Pages can show an empty workspace. Restore your backup on the main PC first if needed. Never restore a blank backup over your existing records.

## One-time setup
1. Go to https://supabase.com/dashboard and create a dedicated Free project. Keep the Data API enabled for the public schema. Save the database password privately. ATLAS does not use it.
2. In SQL Editor, start a new query. Open ATLAS-Setup.sql in a text editor, copy the whole script, paste it into the query and run once. It creates a table with access restricted by authenticated user ID. Do not disable row level security.
3. Under Authentication → Users, use Add user → Create new user. Enter your email and a new password just for ATLAS. Confirm the user (Auto Confirm User if available). For a personal project you can turn off new public signups after creating your user.
4. Copy the project URL (https://PROJECTREF.supabase.co) and the publishable key starting sb_publishable_ from the Connect panel or project API settings. Only enter these in ATLAS. Never use secret, service role or database credentials.
5. To deploy, follow the GitHub Pages steps above. Alternatively, run Start-ATLAS.cmd with Python installed on Windows and open http://127.0.0.1:8784/ on the PC.
6. Open the updated app on the device containing your latest records. If controls look old, close all ATLAS tabs and reopen while online. Select Device sync or Data & backup → Device sync. Enter the project URL, publishable key, and the email and password from step 3. Check the project address, confirm and wait for Synced.
7. Open the site on your phone, tap the database icon → Device sync and repeat step 6 with the same details. An empty new device takes the cloud copy. If it already has different data, download both versions before choosing one. Choose the cloud copy on the phone if the PC has the correct version.
8. Verify with a temporary note. Create it on the PC and check the phone. Edit it on the phone and check the PC. Delete it after checking. Keep both apps open with forms closed. Allow about 20 seconds per direction.

## Behavior and limits
ATLAS stores work locally first and uploads the complete workspace after edits. It checks the cloud every 20 seconds when visible, on reopening and after reconnecting. Close forms to resume. Leave the app open until Synced before switching devices. No closed-app background service. Use one tab per device. Theme and undo history stay local. Incoming changes clear undo history. Export backups regularly, especially before a restore, which also syncs.

Tasks are matched by date and activity name. Independent edits can merge. Avoid moving the same activity on two offline devices. Conflicting task changes or parallel changes to a single collection such as notes can require choosing one whole workspace. Download both versions before replacing either. A free project can pause after inactivity. Resume it in Supabase if necessary.

Only connect on a trusted device. Project administrators can access stored records. There is no end-to-end encryption. Session tokens remain in browser storage. Disconnect removes this browser's saved session and keeps local and remote records. The app has one local workspace per origin. Avoid switching accounts. If sync is unavailable, keep a JSON backup and reconnect to the same project and account.

## Verification
Node 22+ from the source folder: node --test --test-reporter=spec test.js sync.test.js
Rebuild the optional single file with python bundle.py. Use the Pages site for mobile.
Tests simulate the Supabase endpoints. Real auth, SQL execution, mobile devices and cloud deployment require separate verification.
