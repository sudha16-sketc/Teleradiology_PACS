# Feature Implementation Report

## Completed features

| Feature | Commit |
| --- | --- |
| Open available DICOM studies in a browser tab | `e48705a` |
| Export hospital reports as DOCX | `03a9e80` |
| Require clinical history for applicable image uploads | `1649920` |
| Audited clinical-history edits and deletes | `2aa2fc0` |
| Show study series and image counts | `ded3714` |
| Surface patient gender across lists and reports | `8adad2a` |
| Derive and display total turnaround time across study views | `7a522fd` |
| Create, review, and revoke expiring report-share links | `fd26a94` |

## Report sharing

Share links provide read-only access to the current finalized, delivered report. Tokens are generated with cryptographic randomness; only their SHA-256 hashes are stored. Links expire after 1–168 hours (24 hours by default), can be revoked, and are limited to five active links per report. A newer report version invalidates links to older versions. Public retrieval does not expose DICOM images or general study endpoints.

The report-share schema and audit enum changes are in migration `20261125100000_report_share_links`. Apply pending Prisma migrations before deploying the API.

## Validation

The share-link API end-to-end tests and public-viewer UI tests were added. `git diff --check` passed. Prisma generation and test execution could not be completed: pnpm failed before running the command with `EPERM` while renaming an entry in the local pnpm store. Consequently, Prisma generation, type checks, builds, and the added tests remain unverified in this environment.
