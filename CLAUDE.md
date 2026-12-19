
## Cover page (welcome.js) — keep it current with every update
Standing instruction from Saurabh Misra (02.12.2026): whenever SM Chambers is updated, the cover page must be updated too.
- Module count and dense-line count are computed automatically at run time from index.html's scripts + app.css (nothing to edit).
- Release count is read live from GitHub; also raise `RELEASES` in welcome.js to the current commit count with each update.
- Version: bump the CACHE name in sw.js (case-diary-vX.Y.Z) with each update; the cover reads it live. Also set `VERSION` and `UPDATED` in welcome.js and `APP_VERSION` in app.js to match (fallbacks when offline). The More page shows the same version.
- The `wc-about` paragraph is a short description approved by him (19.12.2026, Option A: complete litigation management from consultation to further action, OneDrive case folders, Supreme Today, Bare Acts, supported by Claude). Do NOT add each new feature to it; keep it short. Change it only for a major new area, and ask him first.

## Court holidays (holidays.js)
High Court (Lucknow Bench) and district court (Lucknow) holidays per year. 2027 is PROVISIONAL (U.P. Govt public holidays) until the
official calendars are out; a weekly scheduled task replaces it with the official High Court calendar 2027 and the subordinate courts
calendar / Lucknow District Judge order, sets status 'official', and then switches itself off. Add each new year the same way.
