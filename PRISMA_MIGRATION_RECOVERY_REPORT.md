# Prisma Migration Recovery Report

## Executive summary

**Recovery status: read-only verification complete; no recovery action was performed.**

The empty `20261124130000_study_date_provenance` directory triggers the reported P3015 because it contains no `migration.sql`. Read-only Neon inspection confirms that the tracked `20261124130000_mis_source_provenance` migration is applied, its two provenance columns match the Prisma schema, and there is no ledger row for the empty migration. Prisma's database-to-schema diff contains no missing study-date provenance changes. This supports treating the empty directory as an accidental orphan. No recovery action was performed because this task is read-only and requires explicit authorization before changes.

**Follow-up investigation (2026-12-18):** In WSL, Node `v22.23.2` and pnpm `9.15.9` were activated through NVM; API Prisma CLI/client `5.22.0` ran successfully via `pnpm exec`. Before NVM activation, WSL's `PATH` resolved a Windows pnpm shim, which could not find Linux Node. The API `.env` was consumed by Prisma without displaying its values. SQL inspection used only catalog and migration-metadata `SELECT`s; no patient records or credentials were retrieved.

## Findings

| Finding | Status | Evidence |
| --- | --- | --- |
| P3015 is caused by a migration directory without `migration.sql`. | **VERIFIED** | The local directory exists and is empty; it has no tracked files. The reported P3015 names this path. |
| Git contains no original SQL for `20261124130000_study_date_provenance`. | **VERIFIED** | No matching path in local Git history or tracked tree. GitHub `main` file lookup and path-specific commit lookup also returned no file or commits. |
| Provenance schema fields already have a tracked migration. | **VERIFIED** | Commit `505074d` adds `studyDateProvided` and `sourceModality` to `Study` and adds both columns in `20261124130000_mis_source_provenance/migration.sql`. |
| `studyTime` is not a missing schema change. | **VERIFIED** | It is present in the initial migration `20260828182252_init/migration.sql` and the initial Prisma schema. DICOM parsing, ingestion, and reporting use it. |
| There is a separate `dateProvenance` field/model/enum in current source. | **VERIFIED: NOT FOUND** | Repository search found no `dateProvenance`, `studyDateProvenance`, or equivalent identifier; current code uses `studyDateProvided`. |
| The exact original SQL for the empty migration is known. | **UNVERIFIED** | No original SQL exists in local Git history, tracked files, or remote `main`. The live schema diff contains no distinct provenance change to recover. |
| The tracked provenance migration was applied successfully. | **VERIFIED** | `_prisma_migrations`: `finished_at=2026-11-22T20:56:22.342Z`, `rolled_back_at=NULL`, and `logs` is not populated. |
| The empty migration has a database ledger record. | **VERIFIED: NO ROW** | No `_prisma_migrations` record exists for `20261124130000_study_date_provenance`. |
| The history-audit and report-share migrations are applied. | **VERIFIED: NOT APPLIED** | Neither has a ledger row; Prisma status reports both as pending. Their SQL files are present. |
| Prisma's live diff shows a missing provenance change. | **VERIFIED: NO** | The database-to-datamodel SQL diff does not include `studyDateProvided`, `sourceModality`, or `studyTime`. |

## Root cause and intended purpose

**Root cause — VERIFIED:** Prisma scans the migration directory and requires a `migration.sql`; the named directory has none, producing P3015.

**Intended purpose — PARTIALLY VERIFIED:** The migration name suggests study-date provenance, but no original SQL or distinct application/schema field establishes unique work for it. The live schema confirms that the date-provenance-related columns are already present through the applied `20261124130000_mis_source_provenance` migration. In commit `505074d`, that tracked migration adds:

```sql
ALTER TABLE "Study"
ADD COLUMN "studyDateProvided" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Study"
ADD COLUMN "sourceModality" TEXT;
```

This SQL is quoted from the **existing tracked migration**, not proposed as contents for the missing one. Applying it a second time would fail on duplicate columns. The separate `historyCreatedAt` field is introduced by `20261124120000_mis_history_created_at`; it is not evidence for the missing migration.

## Schema and code evidence

- `Study` in `apps/api/prisma/schema.prisma` contains `studyDateProvided Boolean @default(false)`, `sourceModality String?`, and `studyTime String @default("")`.
- `apps/api/src/dicom/dicom.service.ts` sets `studyDateProvided` based on whether the DICOM date parsed successfully and retains source modality.
- `apps/api/src/analytics/mis-report.service.ts` uses `studyDateProvided` to avoid treating fallback dates as source-provided dates and exports `studyTime`.
- `apps/api/src/dicom/dicom.parser.ts` reads DICOM Study Date and Study Time.
- `apps/api/test/analytics-export.e2e-spec.ts` includes a study using `studyDateProvided`, `studyTime`, and `sourceModality`.
- `20261124160000_study_history_audit/migration.sql` only extends `AuditAction` with `STUDY_HISTORY_UPDATED` and `STUDY_HISTORY_DELETED`.
- `20261125100000_report_share_links/migration.sql` creates the report-share table and its indexes/foreign keys and extends audit enums; it does not depend on study-date provenance fields.

## Migration inventory and ordering

**VERIFIED:** There are 32 migration directories locally. Thirty-one have `migration.sql`; `20261124130000_study_date_provenance` is the only directory without one.

**VERIFIED:** Prisma reports 32 migrations and exactly three pending: `20261124130000_study_date_provenance`, `20261124160000_study_history_audit`, and `20261125100000_report_share_links`. The already tracked `20261124130000_mis_source_provenance` is applied. The study-history-audit and report-share migrations follow by timestamp and have no dependency on study-date provenance columns.

### Neon `_prisma_migrations` rows

The query returned only the applied provenance migration. No `logs` content was selected or displayed.

| Migration | Ledger state | `finished_at` | `rolled_back_at` | `logs` populated |
| --- | --- | --- | --- | --- |
| `20261124130000_mis_source_provenance` | Row present | `2026-11-22T20:56:22.342Z` | `NULL` | No |
| `20261124130000_study_date_provenance` | No row | N/A | N/A | N/A |
| `20261124160000_study_history_audit` | No row | N/A | N/A | N/A |
| `20261125100000_report_share_links` | No row | N/A | N/A | N/A |

## Database impact and safety analysis

### Study provenance columns

| Column | PostgreSQL type | Nullable | Default | Status |
| --- | --- | --- | --- | --- |
| `studyDateProvided` | `boolean` | No | `false` | **VERIFIED; matches Prisma schema and tracked migration** |
| `sourceModality` | `text` | Yes | None | **VERIFIED; matches Prisma schema and tracked migration** |
| `studyTime` | `text` | No | `''::text` | **VERIFIED; matches initial migration and Prisma schema** |

### History attachment and report share objects

**StudyHistoryAttachment — VERIFIED:** The table exists. Its columns match the current schema: `id`, `studyId`, `uploadedById`, `storageKey`, `originalName`, and `mimeType` are non-null `text`; `sizeBytes` is non-null `integer`; `createdAt` is non-null `timestamp without time zone` with `CURRENT_TIMESTAMP` default. Indexes are the primary-key index on `id`, unique indexes on `studyId` and `storageKey`, and a non-unique index on `uploadedById`. Foreign keys match the migration: `studyId` references `Study(id)` with `ON DELETE CASCADE`; `uploadedById` references `User(id)` with `ON DELETE RESTRICT`; both use `ON UPDATE CASCADE`.

**ReportShareLink — VERIFIED: NOT PRESENT:** The table, its indexes, and its foreign keys do not exist in Neon. This is consistent with the report-share migration being pending; no records or report data were queried.

**Relevant audit enum values — VERIFIED: NOT PRESENT:** Neon has none of `STUDY_HISTORY_UPDATED`, `STUDY_HISTORY_DELETED`, `REPORT_SHARE_CREATED`, `REPORT_SHARE_REVOKED`, or `REPORT_SHARE` in the relevant audit enums. The two history values belong to the pending study-history-audit migration; the report-share values belong to the pending report-share migration.

### Schema diff and unrelated drift

`prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script` ran read-only. Its diff contains the expected pending audit enum additions and ReportShareLink table, indexes, and foreign keys. It contains **no** Study provenance-column changes.

The same diff also reports unrelated retention-schema differences: FK actions for retention tables, `updatedAt` database defaults, and two index names differ from the current Prisma datamodel. These are not study-date changes and are not represented by the empty migration. The tracked retention-lifecycle migration itself defines the `ON DELETE CASCADE` FKs and timestamp defaults implicated by this diff. This pre-existing retention drift is outside this recovery and must not be changed as part of it.

No database records or objects were modified.

## Validation and migration status

| Check | Result | Status |
| --- | --- | --- |
| Migration file inventory | 32 directories; one missing `migration.sql` | **VERIFIED** |
| WSL Node / pnpm / Prisma | Node `v22.23.2`; pnpm `9.15.9`; Prisma CLI/client `5.22.0` | **VERIFIED** |
| `prisma validate --schema prisma/schema.prisma` | Schema is valid | **VERIFIED** |
| `pnpm exec prisma migrate status --schema prisma/schema.prisma` | Connected to Neon; 32 migrations found and the three listed above are pending | **VERIFIED** |
| Read-only migration-ledger query | One completed provenance row; no rows for the missing migration, history audit, or report share | **VERIFIED** |
| Read-only database-to-schema diff | No provenance difference; expected pending history/share changes plus unrelated retention drift | **VERIFIED** |
| `prisma generate` | Not run; unnecessary for this read-only verification | **NOT RUN** |

## Files changed

Only this requested report was updated:

- `PRISMA_MIGRATION_RECOVERY_REPORT.md`

No Prisma schema, migration SQL, application code, package manifest, lockfile, or database object was changed.

## Remaining steps

1. The read-only evidence supports removing only the empty, untracked `20261124130000_study_date_provenance` directory from the affected local checkout. **Wait for explicit authorization before doing so.**
2. No replacement SQL, `migrate resolve`, or database change is indicated by the observed Neon state.
3. Keep the unrelated retention drift out of scope and investigate it separately before any future schema changes.
4. After authorization and the directory-only cleanup, rerun `prisma migrate status`; it should show only the two actual pending migrations. Do **not** run `prisma migrate deploy` without separate explicit authorization.

## Unresolved risks

- The missing migration’s original SQL remains unrecoverable; the orphan conclusion is based on the verified absence of a distinct schema change and ledger row.
- The unrelated retention schema drift remains unresolved.
- Removing the empty directory has not been authorized or performed.

## Recovery recommendation

**Recommendation — accidental duplicate/orphan established for the observed Neon state; cleanup is not performed pending authorization.**

All four recovery conditions are verified:

1. `20261124130000_mis_source_provenance` is successfully applied and not rolled back.
2. `Study.studyDateProvided` and `Study.sourceModality` exist with the schema-compatible definitions.
3. There is no `_prisma_migrations` row for `20261124130000_study_date_provenance`.
4. The live schema diff contains no other provenance change corresponding to the empty migration.

The safest recovery is to remove only the empty, untracked `20261124130000_study_date_provenance` directory from the affected local checkout. It is not a migration file tracked by Git; removing it will not delete the applied provenance migration or change Neon. No replacement SQL or `migrate resolve` action is warranted: the existing applied migration owns the matching columns, and the empty migration has no database ledger row. After authorized directory removal, Prisma should no longer treat it as pending; the history-audit and report-share migrations remain pending and unchanged.

This is a recommendation only. No migration directory/file, application source, dependency file, or database object was modified. No `migrate deploy`, `migrate reset`, `migrate resolve`, or `db push` was run.
