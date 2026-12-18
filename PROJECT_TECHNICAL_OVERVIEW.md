# AXIS Teleradiology PACS - Project Technical Overview

**Audit date:** 2026-12-17

**Scope:** Entire repository, including web, API, desktop shell, shared types, database schema/migrations, Docker infrastructure, deployment configuration, scripts, and tests.

**Investigation rule:** This is a read-only architectural audit. The conclusions below are based on actual source and configuration. No application code or configuration was changed.

## 1. Executive Summary

AXIS is a monorepo for a teleradiology/PACS workflow platform. It coordinates hospital study submission, DICOM storage and viewing, radiologist worklists, report creation and review, correction requests, delivery, retention, backup, and administrative operations.

The repository contains a substantial implemented system, not just a prototype:

- A Next.js 14 web application provides role-specific dashboards and workflows.
- A NestJS 10 API provides authentication, RBAC, study management, reporting, DICOM ingestion/DICOMweb proxying, correction and delivery workflows, notifications, analytics, backup, retention, and deletion.
- PostgreSQL with Prisma is the primary transactional database.
- Redis is the centralized session and disposable-cache store.
- Orthanc 1.12.6 stores DICOM objects.
- OHIF 3.13 provides the DICOM viewer.
- A Tauri desktop shell wraps the same web deployment.
- Docker Compose supports a local infrastructure stack.
- Render-oriented private Redis configuration and hosted deployment variables are present.
- The API and web applications have broad unit/E2E test suites.

This is a late-stage, partially production-hardened implementation. Core workflows are present, but there are security, availability, documentation, test-execution, and requirement gaps that prevent classifying the system as fully production-ready.

### Overall status

| Area | Status |
|---|---|
| Authentication and Redis-backed sessions | Implemented; requires production secret, Redis, and TLS/network verification |
| Role-based access control | Implemented broadly; route-level gaps should be continuously reviewed |
| Hospital submission and study metadata | Implemented |
| DICOM, ZIP, and non-DICOM upload handling | Implemented with substantial validation; clinical-history behavior and some upload edge cases remain |
| Orthanc integration | Implemented |
| OHIF integration | Implemented in web and desktop, with availability checks |
| Reporting, PDF print/download, review/delivery | Implemented; Word export is absent |
| Corrections and versioning | Implemented |
| Notifications, audit, analytics, SLA | Implemented |
| Backup and restoration | Implemented through LOCAL/B2 paths; backup validity must be operationally tested |
| Retention, archive, and manual deletion | Implemented as configurable workflows; destructive automation is disabled by default |
| Desktop client | Implemented as a Tauri shell; not a standalone packaged backend |
| Test execution | Tests exist; a verification command in this environment was blocked by a pnpm store EPERM |

## 2. Project Purpose and Objectives

AXIS supports the end-to-end clinical operations of a teleradiology service:

1. A hospital submits patient, clinical, and imaging data.
2. The system validates and stores DICOM or convertable image data.
3. Studies enter a worklist and are assigned to radiologists.
4. Radiologists inspect images and create reports.
5. Managers review, verify, approve, and deliver reports.
6. Hospitals accept reports or request corrections.
7. Administrators operate users, hospitals, routing, backups, retention, reconciliation, and audit controls.

The architecture separates clinical operations from infrastructure components so that:

- The browser uses a same-origin `/api` and `/ohif` surface.
- Orthanc remains private.
- PostgreSQL remains the source of workflow truth.
- Redis supplies session authority and shared rate/session state.
- The web and Tauri desktop clients use the same frontend and session model.

## 3. Repository Structure

```text
/
├── apps/
│   ├── api/                 NestJS API, Prisma, migrations, E2E tests
│   ├── web/                 Next.js web application
│   └── desktop/             Tauri desktop wrapper
├── packages/
│   ├── types/               Shared TypeScript types
│   └── ui/                  Shared UI package
├── infra/
│   ├── orthanc/             Orthanc container/configuration
│   ├── ohif/                OHIF container/configuration
│   ├── redis/               Redis container/bootstrap
│   └── keycloak/            Infrastructure placeholder/unused in runtime
├── tools/
│   └── dicom-compression-poc/  DICOM lossless-compression tooling
├── infrastructure/          Additional infrastructure material
├── docker-compose.yml       Local service stack
├── render.yaml              Render private Redis service definition
├── pnpm-workspace.yaml      pnpm monorepo configuration
└── package.json             Root scripts
```

### Root package scripts

The root [package.json](./package.json) package exposes development, build, database, DICOM provisioning, test, lint, typecheck, and desktop scripts. Important scripts include `dev:all`, `build`, `build:web`, `db:migrate`, `db:seed`, `db:seed-demo`, `dicom:verify`, and desktop build commands.

## 4. Technology Stack

| Technology | Version evidence | Where used | Purpose |
|---|---|---:|---|
| Node.js | Engines `>=20` | Monorepo runtime | API and web tooling |
| pnpm | Engines `>=9` | Workspace package management | Monorepo orchestration |
| NestJS | `^10.3.0` | `apps/api` | API framework, DI, guards, validation |
| Prisma | `^5.15.0` | `apps/api/prisma` | PostgreSQL ORM/migrations |
| PostgreSQL | 16 in Compose | Primary database | Workflow, identity, audit, retention, and metadata |
| Redis | 7.4 in Compose | Sessions and caches | Centralized session validation and disposable state |
| Next.js | `^14.2.0` | `apps/web` | Frontend/App Router server and reverse rewrites |
| React | `^18.3.0` | `apps/web` | UI components |
| TanStack React Query | `^5.50.0` | `apps/web` | Data fetching/caching |
| Zustand | `^5.0.0` package range | `apps/web` | Local client state |
| Tailwind CSS | `^3.4.4` | `apps/web` | Styling |
| Tauri | `^2.12.0` web package; Rust/Cargo shell | `apps/desktop` | Native desktop wrapper |
| Orthanc | 1.12.6 in Compose | DICOM storage/DICOMweb | DICOM object and DICOMweb server |
| OHIF | 3.13.0 in Compose | DICOM viewer | Browser image interpretation |
| RabbitMQ | 3-management in Compose | Infrastructure image | Declared but no confirmed application runtime dependency |
| Keycloak | 24.0 in Compose | Infrastructure image | Declared but not wired into application auth |
| MinIO | Latest in Compose | Infrastructure image | Declared but not a confirmed runtime storage dependency |
| AWS SDK v3 / S3 | `^3.1173.0` | Retention and backup | S3-compatible object storage, including B2 |
| Multer | `^2.3.0` | API uploads | Multipart file ingestion |
| AdmZip | `^0.6.0` | API DICOM ZIP handling | Extraction and archive validation |
| dicom-parser | `1.8.21` | DICOM parsing | P10 metadata parsing |
| JWT | `^9.0.3` | API auth | Short-lived session JWT |
| bcryptjs | `^3.0.3` | Passwords | Password hashing/verification |
| Vitest | `^2.1.9` | Web tests | Unit/component tests |
| Jest + Supertest | Jest `^30.5.1`, Supertest `^7.2.2` | API tests | E2E/API tests |
| ExcelJS | `^4.4.0` | MIS/analytics export | Spreadsheet export |
| Resend | HTTP integration | Password reset | Transactional email |

## 5. Overall System Architecture

```mermaid
flowchart LR
  Browser["Hospital / Radiologist / Manager / Admin browser"]
  Desktop["Tauri desktop shell"]
  Next["Next.js 14 web + same-origin rewrites"]
  API["NestJS API"]
  PG["PostgreSQL 16"]
  Redis["Redis 7.4"]
  Orthanc["Orthanc 1.12.6"]
  OHIF["OHIF 3.13"]
  S3["S3-compatible storage / B2"]
  Email["Resend"]

  Browser --> Next
  Desktop --> Next
  Next -->|/api/*| API
  Next -->|/ohif/*| OHIF
  OHIF -->|DICOMweb via browser| Next
  Next -->|/api/dicom-web/*| API
  API --> PG
  API --> Redis
  API --> Orthanc
  API --> S3
  API --> Email
```

### Request flow

```mermaid
sequenceDiagram
  participant U as Browser/Tauri
  participant W as Next.js
  participant A as NestJS API
  participant R as Redis
  participant P as PostgreSQL
  participant O as Orthanc

  U->>W: Same-origin /api/... or /ohif/...
  W->>A: Reverse-proxy request
  A->>R: Validate JWT jti/session
  A->>P: Load approved active user and application state
  A->>A: RolesGuard and resource-level authorization
  alt Study/DICOM operation
    A->>P: Metadata/workflow transaction
    A->>O: Private DICOM/DICOMweb upstream call
  end
  A-->>W: JSON or binary response
  W-->>U: First-party response/cookie
```

### Deployment architecture

```mermaid
flowchart TB
  subgraph Client
    B["Browser"]
    D["Tauri desktop"]
  end
  subgraph Host["Application host / Render / Docker"]
    W["Next.js web"]
    A["NestJS API"]
  end
  subgraph Infra["Private infrastructure"]
    P["PostgreSQL"]
    R["Redis"]
    Q["RabbitMQ - Docker only"]
  end
  subgraph DICOM["DICOM infrastructure"]
    O["Orthanc"]
    V["OHIF"]
  end
  subgraph Object["Object storage"]
    B2["Backblaze B2 or S3-compatible target"]
  end

  B --> W
  D --> W
  W -->|rewrites| A
  W -->|rewrites| V
  V -->|same-origin DICOMweb| W
  W --> A
  A --> P
  A --> R
  A --> O
  A --> B2
```

## 6. Frontend Architecture

The frontend is a Next.js App Router application under [apps/web/src/app](/apps/web/src/app). The route tree is organized around public login/registration pages and protected dashboard role views.

Major UI areas include:

- Authentication: login, registration, forgot/reset password.
- Hospital: submit study, track studies, reports, study history/timeline.
- Radiologist: worklist, queue, reading room, reports, corrections.
- Manager: verification, assignment, review/delivery, operations.
- Admin: users, hospitals, routing, templates, audit, retention, backups, company settings.
- Analytics and MIS reporting.
- Tauri desktop behavior and update status.

Important frontend modules:

- [apps/web/src/lib/api-client.ts](/apps/web/src/lib/api-client.ts): browser API client, timeout handling, response/error parsing.
- [apps/web/src/lib/permissions.ts](/apps/web/src/lib/permissions.ts): role/route navigation helpers.
- [apps/web/src/lib/store.ts](/apps/web/src/lib/store.ts): frontend session/user state.
- [apps/web/src/middleware.ts](/apps/web/src/middleware.ts): route protection and `/ohif` middleware behavior.
- [apps/web/next.config.mjs](/apps/web/next.config.mjs): same-origin API and OHIF rewrites.
- [apps/web/src/components/reading/OHIFViewer.tsx](/apps/web/src/components/reading/OHIFViewer.tsx): availability check and viewer iframe.
- [apps/web/src/components/report/ReportEditor.tsx](/apps/web/src/components/report/ReportEditor.tsx): report editing UI.
- [apps/web/src/components/report/RichReportEditor.tsx](/apps/web/src/components/report/RichReportEditor.tsx): rich report content and embedded images.
- [apps/web/src/app/(dashboard)/hospitals/submit/page.tsx](/apps/web/src/app/(dashboard)/hospitals/submit/page.tsx): study submission workflow.

The frontend deliberately keeps API and OHIF requests same-origin through Next.js rewrites. This preserves the `httpOnly axis_session` cookie and prevents direct browser access to Orthanc.

## 7. Backend Architecture

NestJS is organized into feature modules. [apps/api/src/app.module.ts](/apps/api/src/app.module.ts) registers Prisma, Redis, Auth, Studies, Worklist, Reports, Reviews, Users, Hospitals, Audit, Analytics, AI, DICOMweb, DICOM, Corrections, Notifications, Health, SLA, Backup, Retention, Templates, Company, Reconciliation, and Manual Deletions modules.

The global guards are:

- `AuthGuard` for JWT/cookie/session validation.
- `RolesGuard` for route role metadata.

Both are registered globally in `AppModule`.

Important backend characteristics:

- Validation is global via `ValidationPipe({ whitelist: true, transform: true })`.
- CORS is centrally resolved.
- Security headers, correlation IDs, structured logging, upload-body limits, and targeted rate limiting are installed in [apps/api/src/main.ts](/apps/api/src/main.ts).
- PostgreSQL transactions and serializable operations are used for consequential workflow transitions.
- Audit rows are generated for study/report/workflow operations.
- Resource-level authorization is implemented in services, not only at route level.

## 8. Database Architecture

The primary database is PostgreSQL accessed through Prisma.

```mermaid
erDiagram
  Hospital ||--o{ User : employs
  Hospital ||--o{ Patient : owns
  Hospital ||--o{ Study : submits
  Patient ||--o{ Study : has
  Study ||--o{ Series : contains
  Series ||--o{ Instance : contains
  Study ||--o{ Report : has
  Report ||--o{ ReportVersion : snapshots
  Study ||--o{ ChangeRequest : receives
  Study ||--o{ Assignment : receives
  Study ||--o{ WorklistItem : has
  Study ||--o{ DeliveryAttempt : has
  Study ||--o{ StudyRetention : has
  Study ||--o{ RetentionArchive : has
  Study ||--o{ ReportImage : contains
  Study ||--o{ StudyHistoryAttachment : contains
  User ||--o{ AuditLog : creates
  User ||--o{ Notification : receives
  BackupRun ||--o{ RetentionArchive : verifies
```

Core models:

- `User`, `PasswordResetToken`, `AuthRateLimit`
- `Hospital`, `Site`
- `Patient`
- `Study`, `Series`, `Instance`, `WorklistItem`
- `Report`, `ReportVersion`, `ReportTemplate`, `ReportImage`
- `StudyHistoryAttachment`
- `ChangeRequest`, `Assignment`
- `AuditLog`, `Notification`
- `RoutingRule`
- `DeliveryAttempt`
- `AIJob`
- `CompanySettings`
- `BackupRun`
- `StudyReconciliationRun`
- `SlaConfig`
- `StudyRetention`, `RetentionNotification`, `RetentionArchive`, `RetentionAuditLog`, `RetentionJob`
- `ManualDeletionArchive`

Key constraints and relationships include unique patient IDs, study UID, accession number, series UID, SOP UID, report study/version combination, report-version combination, worklist study, and retention study.

Important migration families:

- Initial/auth/RBAC/workflow migrations starting 20260828-20260905.
- DICOM hierarchy and Orthanc linking.
- Report templates and report content fields.
- Corrections and notifications.
- Production hardening.
- Auth recovery and strict phone validation.
- DICOM availability/reconciliation.
- B2 backup metadata.
- Report editor images/company settings.
- Retention lifecycle, safety, legal-hold boundaries.
- Study history form and supporting files.
- MIS source provenance and manual-deletion archives.

The schema is well indexed on status, hospital, radiologist, dates, retention, audit, and operational identifiers. Potential schema-evolution items should be checked against the latest migration set before deploying, especially if legacy databases were migrated partially.

## 9. Authentication and Authorization

### Registration and approval

Public `POST /api/auth/register` creates a pending registration. Registration fields include name, email, role, organization, hospital, phone, password, and optional license number.

Administrators use:

- `GET /api/auth/registration-requests`
- `POST /api/auth/registration-requests/:id/approve`
- `POST /api/auth/registration-requests/:id/reject`

### Login

Login verifies credentials and account status, creates a signed JWT with a Redis-backed session, and sets the `axis_session` httpOnly cookie.

The session implementation:

- JWT issuer/audience/algorithm: `axis-api`, `axis-web`, HS256.
- Session authority is Redis.
- The cookie is validated against Redis by JTI.
- `authVersion` revokes sessions when a user’s security state changes.
- Failed login and registration abuse controls exist.

Password reset uses one-time token hashes, an expiry, and optional Resend email delivery.

### Roles

The system defines:

- `ADMIN`
- `MANAGER`
- `RADIOLOGIST`
- `HOSPITAL`

RBAC is applied through `@Roles()` and route-level decorators. Resource-level checks further constrain study access by hospital, assignment, and workflow state.

Notably, [apps/api/src/ai/ai.controller.ts](/apps/api/src/ai/ai.controller.ts) now restricts AI endpoints to `ADMIN`, `MANAGER`, and `RADIOLOGIST`, avoiding the earlier-style unauthenticated role metadata path described in the attached bug report.

## 10. Complete Feature Inventory

| Feature | Implementation evidence | Status | Known limitation |
|---|---|---|---|
| Public registration | `AuthController.register`, `AuthService.register` | Implemented | Approval required; registration role behavior depends on admin decision |
| Login/session/logout | `AuthController`, `AuthService`, Redis session store | Implemented | Redis is required and must be reliable |
| Password reset | Reset DTOs, token model, email service | Implemented | Delivery depends on Resend configuration |
| RBAC | Global guards and route `@Roles()` | Implemented | Route-level and service-level checks must remain synchronized |
| Patient/study submission | Hospital submit UI; `StudiesService.submit` | Implemented | Creation is coupled to upload validation for DICOM |
| DICOM folder upload | Disk staging, multiple files, parser/Orthanc pipeline | Implemented | Large studies and ZIP bombs require operational testing |
| ZIP upload | `zip-archive.ts`, archive guards | Implemented/hardened | Archive consistency and malformed-header edge cases need test execution |
| PNG/JPEG image upload | Frontend accepts PNG/JPEG; backend conversion pipeline | Implemented | Conversion and treatment of non-DICOM studies must be verified end-to-end |
| Clinical history | Stored on `Study`, supporting attachment | Implemented but behavior mismatch | UI currently requires history for every upload; requirement asks history mandatory only for non-DICOM |
| Clinical history viewing | `StudyHistoryController.getHistory` | Implemented | Radiologist/hospital visibility follows `assertCanView` |
| Clinical history attachment | Upload/download endpoints | Implemented | No edit/delete text or attachment replacement endpoint |
| DICOM hierarchy | `Study`, `Series`, `Instance` | Implemented | UID collisions and duplicate accession handling need strict operational review |
| DICOM viewer | OHIF iframe plus `/dicom-web` proxy | Implemented | Desktop can pop out; browser requirement may be unimplemented |
| Viewer availability/recovery | Availability endpoint/panel/reingest | Implemented | Orthanc/OHIF availability depends on deployment health |
| Worklist | `WorklistController/Service` | Implemented | Assignment and routing policy is configurable |
| Radiologist assignment | Assignment model and worklist endpoints | Implemented | Route/state edge cases should remain tested |
| Reports/drafts/signoff | `ReportsService` | Implemented with versioning | State machine bypass and integrity edge cases require review |
| PDF/report print | Server PDF plus print-optimized page | Implemented | PDF is custom text rendering, not a full HTML/layout engine |
| Word report generation | No `.docx` endpoint/library | Not implemented |
| Report templates | Templates CRUD and for-study endpoint | Implemented |
| Rich report editor | HTML content and report images | Implemented | HTML sanitization and image lifecycle need tests |
| Report version history | `ReportVersion` and versions endpoint | Implemented | Access and immutability behavior needs security review |
| Corrections | Correction request/approve/reject/respond | Implemented | Complex state transitions need broad E2E verification |
| Hospital review/accept/complete | `ReviewsController/Service` | Implemented |
| Shareable study links | No public share token/model/endpoint | Not implemented |
| Image counts | `seriesCount`, `instanceCount` in submission and reading UI | Implemented |
| Gender visibility | Patient gender in history, metadata, print | Implemented |
| TAT visibility | Worklist TAT and analytics TAT | Implemented |
| Notifications | Database notifications and UI bell | Implemented |
| Audit log | Audit model/controller and workflow writes | Implemented |
| Analytics/MIS | Overview, TAT, hospital performance, MIS export | Implemented |
| Routing | Routing-rule CRUD/builder | Implemented |
| SLA configuration | Per-priority `SlaConfig` | Implemented |
| Backup | LOCAL and B2 backup/restore/verify | Implemented, execution risk | Verify backup paths and restore in isolated environment |
| Reconciliation | Database/Orthanc comparison | Implemented |
| Retention | Hold, lifecycle, archive, notifications, cron | Implemented; automation disabled by default |
| Manual deletion/restoration/purge | Archive/delete/restore/purge endpoints | Implemented with retention safeguards |
| AI jobs | Job listing/detail endpoints | Implemented/limited | No confirmed inference worker or model execution |
| Desktop | Tauri shell with native pop-out and file selection | Implemented | Requires web deployment and native build prerequisites |
| Seeded test users | `apps/api/prisma/seed.ts` | Partial | It seeds seven accounts, not the exact six-user/three-role setup |

## 11. End-to-End Application Workflows

### Authentication

1. Browser opens `/login` or `/register`.
2. Public controller calls `AuthService`.
3. Login verifies bcrypt password and approved active status.
4. A JWT JTI is stored in Redis with user/session metadata.
5. API sets `axis_session` in a cookie.
6. Subsequent requests pass `AuthGuard`, Redis validation, database user lookup, and `RolesGuard`.

### Hospital study submission

1. Hospital opens `/hospitals/submit`.
2. Browser/native desktop selection collects DICOM, ZIP, PNG, or JPEG files.
3. Frontend validates patient name, age, gender, and clinical history.
4. Request is multipart `POST /api/dicom/ingest`.
5. `DicomController.ingest()` receives disk-staged files and calls `DicomService.ingestDicom()`.
6. Archive/raw files are normalized, validated, decompressed, parsed, compressed when required, and uploaded to Orthanc.
7. PostgreSQL creates/updates the patient and study, DICOM hierarchy, SLA/worklist data, and audit entries.
8. The optional supporting history attachment is uploaded separately through `POST /api/studies/:studyUid/history/attachments`.

### Study opening and viewing

1. Worklist/tracker routes to `/reading/:studyUid`.
2. Frontend requests study, series, priors, history, and report data.
3. `OHIFViewer` checks `/api/dicom-web/availability/:studyUid`.
4. OHIF loads `/ohif/viewer?StudyInstanceUIDs=...`.
5. OHIF requests DICOMweb through Next.js.
6. Next.js proxies to `DicomWebController`, then `DicomWebService`.
7. API validates role and study scope, calls Orthanc privately, and streams the response.

### Reporting

1. Assigned radiologist opens the reading page.
2. Draft is saved via `PATCH /api/reports/:studyUid/draft`.
3. `ReportsService.saveDraft()` creates/updates a report and sets the study to `REPORT_DRAFT`.
4. Sign-off creates signed report state and audit/worklist timestamps.
5. Manager reviews/approves/releases/delivers.
6. Hospital sees only deliverable report states, reviews/accepts/completes, or requests correction.
7. Signed/approved report versions are stored in `ReportVersion`.

### Clinical history attachments

1. Submission UI collects patient/history fields and optional PDF/JPEG/PNG.
2. DICOM ingest creates the study.
3. History attachment is uploaded only for HOSPITAL_SUBMITTED/UNASSIGNED states.
4. Attachment metadata is stored in PostgreSQL and binary bytes on disk.
5. Download is role/scoped by `assertCanView`.

### Archival and retention

1. Completed studies become retention candidates based on policy and timestamps.
2. Retention scheduling creates jobs/notifications.
3. Recipients can hold/cancel/respond.
4. Eligibility requires backup and lifecycle checks.
5. Archives are created in local/B2 storage and metadata is verified.
6. Destructive cleanup only proceeds when scheduler, deletion, dry-run, archive, and backup flags permit it.

## 12. API Documentation

All API routes below are prefixed with `/api`.

| Controller area | Routes | Main responsibilities | Typical authorization |
|---|---|---|---|
| Auth | `POST /auth/register`, `login`, `forgot-password`, `reset-password`, `logout`, `refresh`, `GET/PATCH /auth/me`, registration approval/rejection | Identity/session/registration | Public where indicated; ADMIN for approvals |
| Studies | `GET /studies`, `GET /studies/:uid`, series, priors, `POST /studies`, `PATCH /studies/:uid/status` | Study metadata/listing/status | Role/resource scoping |
| Study history | `GET /studies/:uid/history`, attachment upload/download | Clinical history/attachments | All roles for view; hospital/admin/manager upload |
| DICOM | `POST /dicom/ingest`, `POST /dicom/reingest/:uid` | Upload and DICOM ingestion/recovery | Hospital/admin/manager |
| DICOMweb | `GET/HEAD /dicom-web/*`, availability | Orthanc proxy/viewer access | Authenticated role; study scope in service |
| Worklist | `GET /worklist`, radiologists, mine, `POST /worklist/:uid/assign` | Queue and assignment | Role-specific |
| Reports | `GET /reports`, hospital reports, versions/detail, create/draft/sign/amend/validate/change/verify/release/delivery | Report lifecycle | Radiologist/manager/admin/hospital as appropriate |
| Report images | Upload/get/delete report images | Rich report content | Role/resource scoping |
| Reviews | Review, approve, deliver, hospital change/accept/complete | Review and delivery workflow | Role-specific |
| Corrections | Request/begin/list/approve/reject | Correction workflow | Hospital/radiologist/manager/admin |
| Notifications | List, unread count, read-all, read one | In-app notifications | Authenticated |
| Audit | Search/list audit records | Audit visibility | ADMIN/MANAGER/RADIOLOGIST/HOSPITAL as code permits |
| Analytics | Overview, TAT, hospital performance, MIS report | Operational reporting | Role/service scope |
| SLA | Overview/config | SLA thresholds and breach visibility | Role-specific |
| Users | CRUD/list/detail | User administration | ADMIN |
| Hospitals | List/create/detail | Hospital administration | Role-specific |
| Templates | CRUD and for-study lookup | Report templates | Role-specific |
| Company | Get/update company profile | PDF/report footer | ADMIN/MANAGER |
| AI | List/detail AI jobs | AI job metadata | ADMIN/MANAGER/RADIOLOGIST |
| Backup | List/create/verify/restore | Backup operations | Restricted by roles |
| Retention | Preview/execute/jobs/hold/respond | Retention lifecycle | Restricted |
| Retention cron | Internal tick | Scheduler trigger | Dedicated cron secret/rate limit |
| Reconciliation | List/detail/run | Orthanc/PostgreSQL reconciliation | Restricted |
| Manual deletions | List/study delete/restore/purge | Recently deleted archive | Restricted |
| Health | Live/ready | Liveness/readiness | Public |

The controllers, DTOs, services, and error handling are in [apps/api/src](/apps/api/src).

## 13. File Upload and DICOM Processing

Upload implementation is under [apps/api/src/dicom](/apps/api/src/dicom).

### Limits and staging

The controller stages multipart files to disk with per-request temporary directories and removes them in `finally`. It accepts up to `MAX_INSTANCES` files and uses `MAX_FILE_BYTES` per file. A ZIP pipeline supports extraction with limits on entry count, aggregate uncompressed size, entry size, paths, and executable signatures.

### Processing

The DICOM service:

- Detects raw DICOM, ZIP, PNG, and JPEG inputs.
- Parses DICOM P10 metadata for study, series, and instance identifiers.
- Generates study hierarchy and metadata.
- Compresses or verifies supported pixel data according to configured transfer-syntax policy.
- Uploads objects to Orthanc.
- Creates/updates PostgreSQL study metadata and DICOM hierarchy.
- Sets receiving/validation/unassigned workflow states.

### Non-DICOM images

The frontend labels PNG/JPEG uploads and the backend contains conversion support. A newly converted DICOM is then uploaded through the same pipeline. The exact conversion implementation and system-Python prerequisites should be verified in a live environment.

### Known upload risks

- ZIP and multipart behavior should be executed in a capacity environment that simulates the maximum file/count limits.
- Disk staging significantly reduces heap pressure, but aggregate disk and request-duration limits still need operational quota monitoring.
- Malformed ZIP and DICOM edge cases should be covered by the test suite.
- A single study UID collision or mismatched accession/patient data can alter or reject workflow rows.

## 14. DICOM Viewer Integration

Orthanc stores DICOM objects and exposes DICOMweb. OHIF runs as a separate container and is proxied behind `/ohif` through Next.js.

The API DICOMweb proxy:

- Requires authentication and role metadata.
- Has an allow-list of read operations.
- Restricts study scope at the service layer.
- Uses private Orthanc credentials.
- Does not forward arbitrary client authorization or hop-by-hop headers.
- Supports availability checking and reconciliation.

Browser integration is iframe-based. Tauri provides an explicit native secondary-window action. The web UI itself does not currently expose a general separate-tab or separate-window button.

Orthanc and OHIF availability should be treated as deployment dependencies. Their private networking, credentials, and health checks must be verified in hosted environments.

## 15. Reporting System

The reporting system uses `Report`, `ReportVersion`, report templates, rich HTML content, report images, and review/delivery state.

Implemented capabilities include:

- Draft save.
- Radiologist sign-off.
- Manager validate/verify/release/approve.
- Hospital delivery/review/accept.
- Correction/revision workflow.
- Report version history.
- Content hashing.
- Print-optimized report page.
- Server-generated PDF attachment for delivered hospital reports.
- Critical-finding fields and acknowledgments.
- Rich text and embedded report images.
- Barcode/scannable study identifier in PDF output.

The PDF implementation is a custom text-stream PDF builder in [apps/api/src/reports/reports.service.ts](/apps/api/src/reports/reports.service.ts), not a browser/PDF library.

Word export is absent. There is no `.docx` MIME route, Word library, or DOCX generation implementation.

## 16. Storage and Retention Architecture

### Primary data

- PostgreSQL stores metadata, workflow state, reports, audit, user, and retention records.
- Orthanc stores DICOM objects.
- Local API filesystem stores report images and study-history attachments.
- S3-compatible object storage is used for backups and retention archives.

### Retention

Retention models represent eligibility, notifications, holds, jobs, archives, audit logs, and deletion status.

The default configuration is conservative:

- Scheduler disabled.
- Retention dry-run enabled.
- Retention deletion disabled.
- Backup deletion disabled.
- DICOM archive disabled.

### Recently deleted

Manual deletion archives retain metadata and artifact references for a configurable period before purge eligibility.

## 17. Infrastructure and Deployment

### Local Docker Compose

`docker-compose.yml` defines PostgreSQL, Redis, RabbitMQ, Orthanc, Keycloak, MinIO, and OHIF.

Only PostgreSQL, Redis, Orthanc, OHIF, and the application are confirmed runtime dependencies. RabbitMQ, Keycloak, and MinIO are not used by confirmed application code paths and should be considered optional/deprecated infrastructure unless future integration documentation proves otherwise.

### Hosting

The repository contains Render private Redis configuration. Frontend and backend deployment URLs are provided by environment variables rather than being hard-coded across the application.

Environment variable families include:

- Application/public URL and API/APP ports.
- CORS/trust proxy/security headers.
- Database.
- Authentication/session/Redis.
- Orthanc and OHIF.
- DICOM compression and upload limits.
- Resend email.
- S3/B2 backup.
- Retention/lifecycle.
- Local report/history storage.
- Desktop server URL.

Actual secret values must not be stored or rendered in documentation.

### Networks and ports

Docker Compose exposes or declares:

- PostgreSQL `5432`
- Redis `127.0.0.1:6379`
- RabbitMQ `5672`, management `15672`
- Keycloak `8180`
- MinIO `9000/9001`
- OHIF `3001`
- Orthanc only on the private Compose network.

Local requirements are not explicitly documented as production hardware/licensing specifications.

## 18. Security Architecture

Confirmed controls include:

- Global JWT cookie authentication.
- Redis-backed sessions.
- Approved-active account status checks.
- JWT issuer, audience, algorithm, JTI, and auth-version validation.
- Role guards.
- Resource-level hospital/assignment checks.
- Password hashing and reset-token hashing.
- Login/registration/rate-limit controls.
- CORS allow-list.
- Security response headers.
- Request correlation IDs.
- Input validation and DTO whitelisting.
- Private Orthanc credentials and DICOMweb proxy header filtering.
- Read-only DICOMweb proxy behavior.
- File magic/signature validation for ZIP, report images, and history attachments.
- Sanitization and HTML reporting helpers.
- Session and audit logging.

Confirmed or high-priority review areas:

- Secrets and weak-placeholder validation must be enforced at deployment.
- Redis outage fails closed.
- Study UID/accession uniqueness and tenant ownership must be reviewed transactionally.
- DICOMweb paths, query filters, and upstream URL construction should be covered by adversarial tests.
- Report and study state transitions should be constrained to server-tested state machines.
- AI routes now have roles, but service-level tenant scoping should be explicitly verified.
- RabbitMQ/Keycloak/MinIO configuration must not be mistaken for active security controls.

The attached external bug report should not be treated as current evidence without source reconciliation. It is not a substitute for this audit, and several findings it describes appear inconsistent with the current hardened DICOMweb proxy and session implementation.

## 19. Testing and Quality Assurance

### API tests

The API has 32 E2E Jest/Supertest specs covering:

- Authentication and password recovery.
- Role navigation and worklist authorization.
- DICOM parsing, ZIP hardening, compression, availability, and reconciliation.
- Reporting state machines.
- Review/delivery.
- Corrections.
- Notifications.
- Security and production hardening.
- Redis sessions.
- Retention lifecycle and cron.
- B2 backups.
- Manual deletion.
- Report editor.
- Phone validation.

Test setup creates an application and exercises PostgreSQL/Redis-backed behavior. It is not a purely mocked unit suite.

### Web tests

The web suite has Vitest coverage for:

- Middleware.
- API client/error handling.
- Platform and Next.js rewrites.
- DICOM file selection.
- Reading layout.
- Report access and HTML.
- Permissions and role navigation.
- Store/state.
- Analytics display.
- Desktop updater and error reporting.
- Study history dialog.

### Verification observations

No application files were modified during this audit. A `git status` check returned no output.

Safe verification commands were attempted for API typecheck, web typecheck, and web tests. All were blocked before execution by a pnpm workspace/store error:

`EPERM: operation not permitted, rename ... pnpm store ...`

This is an environment/tooling verification failure, not evidence of a source compile/test failure.

## 20. Current Development Stage

| Module | Status | Evidence | Remaining work |
|---|---|---|---|
| Web application | Complete and implemented | Next App Router pages and components | Browser E2E coverage and production visual/accessibility validation |
| API | Implemented but requires testing | Nest modules/controllers/services and E2E suite | Execute full suite and remediate failures |
| Authentication | Implemented but production verification required | JWT/Redis/registration/reset implementation | Verify secrets, Redis TLS/network, account lifecycle |
| RBAC | Implemented | Guards and route decorators | Periodic route/service authorization review |
| DICOM ingest | Implemented, hardened, requires testing | Disk staging, parser, ZIP validation, Orthanc upload | Capacity, malformed-file, and duplicate-UID testing |
| Orthanc/OHIF | Implemented | Docker and reverse proxy integration | Live availability and separate-window/browser verification |
| Reporting | Implemented | Report, versions, PDF, templates, rich editor | Word export and state-integrity hardening |
| Corrections | Implemented but requires testing | Correction models/controllers/services/tests | Full state-machine edge-case test execution |
| Audit/notifications | Implemented | Models/controllers/workflow writes | Retention, PII, and delivery expectations |
| Analytics/SLA | Implemented | Server-derived calculations and UI | Validate source semantics against real clinical operations |
| Backup | Implemented, execution-sensitive | LOCAL/B2 backup/verify/restore code | Isolated restore and checksum drills |
| Retention/deletion | Implemented; intentionally inactive | Feature-rich models/services and default off flags | Compliance review and live dry-run/approval process |
| Desktop | Implemented shell | Tauri Rust/native bridge | Signing, updater, installer and enterprise deployment verification |
| Test suite | Implemented but execution blocked | 32 API specs and web Vitest suite | Resolve pnpm store permissions and run suites |
| Six exact test users | Partially implemented | Seed creates 7 accounts | Define and seed exact requested three-role split |

## 21. Known Issues and Technical Debt

### Confirmed from code

- Clinical history is currently required in the submission UI for all upload types, despite the requirement to skip it for DICOM/ZIP.
- There is no edit or delete endpoint for clinical-history text.
- Word report export is absent.
- Shareable public study links are absent.
- Browser-only OHIF separate-tab/window behavior is absent; separate-window handling is limited to Tauri.
- The seed script has development credentials and must not run against production.
- RabbitMQ, Keycloak, and MinIO are configured in Docker but are not confirmed application dependencies.
- The exact rendered PDF uses custom text layout and may not preserve complex rich HTML/CSS.
- AI service exposure and data scoping require explicit tenant tests.
- Storage directories for report/history files must be persistent in hosted deployments.

### Confirmed by configuration or execution evidence

- The pnpm store error prevented test/typecheck execution in this environment.
- No live Docker, PostgreSQL, Redis, Orthanc, or OHIF health was verified in this read-only audit.
- No live hosted deployment was tested.
- The attached bug report is not wholly aligned with the current source and should be reconciled as historical or stale findings.

### Potential risks requiring investigation

- Production scale of ZIP/DICOM memory/disk and concurrency.
- UID and accession uniqueness collisions.
- Live backup restore validity.
- External-provider licensing and network requirements.
- Identity provider integration because Keycloak is present but unused.
- Whether RabbitMQ or Redis will be used for future/background queue work; Redis is present but no RabbitMQ application integration was found.
- Compliance with data-retention, HIPAA-like/medical, and local privacy requirements.
- Static-IP/firewall requirements for Orthanc and hospital access.
- Cloudflare authentication policy and tunnel/Access suitability.

## 22. Pending Requirements

| Requirement | Status | Evidence | Missing work |
|---|---|---|---|
| 1. Open DICOM viewer in separate tab/window | Partially implemented | Tauri `openViewerWindow()`; OHIF iframe in [OHIFViewer.tsx](/apps/web/src/components/reading/OHIFViewer.tsx) | Add browser pop-out with same-origin/pinned URL and session checks |
| 2. Mandatory clinical history for non-DICOM uploads | Not fully verified/partially implemented | Submission UI requires clinical history for every file; backend DTO can require it when history fields are present | Classify selected files first and require history only for PNG/JPEG/non-DICOM |
| 3. Skip clinical history for DICOM/ZIP | Not implemented as intended | UI always requires name/age/gender/history | Make history fields optional/hidden or bypassed for DICOM/ZIP |
| 4. Word report generation | Not implemented | PDF print/server route exists only | Add DOCX dependency or standard OOXML builder, route, UI action, tests |
| 5. Clinical history editing/deletion | Not implemented | Read and supporting-file upload endpoints exist | Add PATCH/DELETE endpoints and UI actions with pre-assignment and role/state guards |
| 6. Display image counts | Implemented | `seriesCount`, `instanceCount` in study model and submission/metadata UI | Verify counts after ZIP/raw/nondicom uploads |
| 7. Gender visibility | Implemented | Gender in submit, patient model, history dialog, metadata and print | Add consistent labels/enums and verify no values leak unexpectedly |
| 8. TAT visibility | Implemented | Study, worklist, report-list, and detail APIs derive total `tatMinutes` from `receivedAt ?? createdAt` through `completedAt`; analytics also reports reporting TAT from assignment through sign-off | None |
| 9. Shareable study links | Not implemented | No public token/share model or route found | Define authorization model, expiring signed tokens, UI, audit, and revocation |
| 10. Fix DICOM viewer/server availability | Implemented partially; operationally unverified | Availability API, recovery panel, reconciliation | Verify live services, restart behavior, networking, health and reingest |
| 11. Fix ZIP multi-DICOM uploads | Implemented with extraction/hardening; live verification pending | ZIP extraction and DICOM hierarchy code/tests | Run real ZIP fixtures and large/mixed archives |
| 12. Create six test users across three roles | Partial | Seed creates 7: 1 admin, 1 manager, 2 radiologists, 3 hospital | Decide exact role split and seed exact six accounts |
| 13. Local hosting hardware/software requirements | Not completed | Docker/Compose and desktop docs exist | Produce measured CPU/RAM/disk/network requirements |
| 14. Licensing/purchase requirements | Not completed | DICOM setup licensing note only | Document Orthanc/OHIF/pacs vendor, OS, PACS, and healthcare licensing due diligence |
| 15. Static IP/open-port requirements | Not completed | Compose ports and private Orthanc config exist | Document deployment-specific public/private ports, firewall, DNS and static-IP need |
| 16. Cloudflare authentication option | Not implemented/documented | No Cloudflare configuration found | Evaluate Access/Zero Trust, DNS, tunnels, WebSocket, cookie, DICOM viewer, and Tauri requirements |

## 23. Prioritized Development Roadmap

### P0 - Security and integrity

1. Reconcile and test all authentication and DICOMweb access controls.
2. Add adversarial tests for UID collisions, cross-hospital access, report state transitions, and shareability.
3. Rotate/decommission seed credentials and make production seeding impossible.
4. Add production startup checks for secrets, Redis, database, Orthanc, and OHIF.

### P1 - Requirements and clinical correctness

1. Implement file-type-aware clinical-history rules.
2. Add clinical-history edit/delete.
3. Implement Word export.
4. Add browser separate-tab viewer pop-out.
5. Implement a secure shareable-link model if it is operationally required.
6. Complete exact test-user seeding and role matrix.

### P2 - Reliability

1. Resolve pnpm store permissions and run API and web suites.
2. Execute backup restore, retention dry-runs, and Orthanc/OHIF availability drills.
3. Load-test mixed ZIP, folder, and non-DICOM uploads.
4. Add live deployment smoke tests and service health dashboards.

### P3 - Operations and governance

1. Publish hardware/software sizing.
2. Publish licensing and purchase requirements.
3. Publish static-IP/firewall/network design.
4. Evaluate Cloudflare Access/Tunnel.
5. Decide whether RabbitMQ, Keycloak, and MinIO are part of the supported architecture.

## 24. Important Source Files and Responsibilities

| Source | Responsibility |
|---|---|
| [package.json](/package.json) | Root workspace scripts |
| [pnpm-workspace.yaml](/pnpm-workspace.yaml) | pnpm workspace boundaries |
| [docker-compose.yml](/docker-compose.yml) | Local infrastructure |
| [render.yaml](/render.yaml) | Render private Redis service |
| [apps/api/src/app.module.ts](/apps/api/src/app.module.ts) | API module composition and global guards |
| [apps/api/src/main.ts](/apps/api/src/main.ts) | API bootstrap, middleware, CORS, prefix, port |
| [apps/api/prisma/schema.prisma](/apps/api/prisma/schema.prisma) | Database models and enums |
| [apps/api/prisma/seed.ts](/apps/api/prisma/seed.ts) | Account/hospital seed |
| [apps/api/src/auth/auth.guard.ts](/apps/api/src/auth/auth.guard.ts) | Session/JWT authentication |
| [apps/api/src/auth/roles.guard.ts](/apps/api/src/auth/roles.guard.ts) | Role authorization |
| [apps/api/src/auth/auth.service.ts](/apps/api/src/auth/auth.service.ts) | Login/register/reset/session behavior |
| [apps/api/src/dicom/dicom.controller.ts](/apps/api/src/dicom/dicom.controller.ts) | Multipart ingest/reingest |
| [apps/api/src/dicom/dicom.service.ts](/apps/api/src/dicom/dicom.service.ts) | DICOM parsing/storage/workflow |
| [apps/api/src/dicom/zip-archive.ts](/apps/api/src/dicom/zip-archive.ts) | ZIP extraction and validation |
| [apps/api/src/dicomweb/dicomweb.service.ts](/apps/api/src/dicomweb/dicomweb.service.ts) | Authorized Orthanc proxy |
| [apps/api/src/studies/studies.service.ts](/apps/api/src/studies/studies.service.ts) | Study metadata/workflow/listing |
| [apps/api/src/studies/study-history.service.ts](/apps/api/src/studies/study-history.service.ts) | Clinical-history/attachment storage |
| [apps/api/src/worklist/worklist.service.ts](/apps/api/src/worklist/worklist.service.ts) | Worklist and assignment |
| [apps/api/src/reports/reports.service.ts](/apps/api/src/reports/reports.service.ts) | Report lifecycle/PDF |
| [apps/api/src/reviews/reviews.service.ts](/apps/api/src/reviews/reviews.service.ts) | Review/delivery/hospital acceptance |
| [apps/api/src/corrections/corrections.service.ts](/apps/api/src/corrections/corrections.service.ts) | Correction workflow |
| [apps/api/src/retention/retention.service.ts](/apps/api/src/retention/retention.service.ts) | Retention operations |
| [apps/api/src/backup/backup.service.ts](/apps/api/src/backup/backup.service.ts) | Backup operations |
| [apps/api/src/analytics/analytics.service.ts](/apps/api/src/analytics/analytics.service.ts) | Operational analytics |
| [apps/api/src/sla/sla.service.ts](/apps/api/src/sla/sla.service.ts) | SLA and TAT calculations |
| [apps/api/src/audit/audit.service.ts](/apps/api/src/audit/audit.service.ts) | Audit logging |
| [apps/web/next.config.mjs](/apps/web/next.config.mjs) | API/OHIF rewrite configuration |
| [apps/web/src/lib/api-client.ts](/apps/web/src/lib/api-client.ts) | Frontend HTTP client |
| [apps/web/src/app/(dashboard)/hospitals/submit/page.tsx](/apps/web/src/app/(dashboard)/hospitals/submit/page.tsx) | Study submission UI |
| [apps/web/src/components/reading/OHIFViewer.tsx](/apps/web/src/components/reading/OHIFViewer.tsx) | Viewer and availability UI |
| [apps/web/src/components/report/ReportEditor.tsx](/apps/web/src/components/report/ReportEditor.tsx) | Report editor |
| [apps/web/src/components/report/RichReportEditor.tsx](/apps/web/src/components/report/RichReportEditor.tsx) | Rich report/editor images |
| [apps/web/src/components/report/ReportActions.tsx](/apps/web/src/components/report/ReportActions.tsx) | Save/sign/amend/print actions |
| [apps/desktop/src-tauri/src/lib.rs](/apps/desktop/src-tauri/src/lib.rs) | Desktop native shell |

## 25. Glossary

- **PACS:** Picture Archiving and Communication System.
- **DICOM:** Digital Imaging and Communications in Medicine.
- **DICOM UID:** Globally unique identifier for a study, series, or instance.
- **DICOMweb:** HTTP/DICOM REST API, including QIDO-RS, WADO-RS, and STOW-RS.
- **Orthanc:** Open-source DICOM server used for storage and DICOMweb.
- **OHIF:** Open Health Imaging Foundation viewer.
- **Teleradiology:** Remote interpretation and reporting of radiology studies.
- **TAT:** Turnaround time.
- **SLA:** Service-level agreement/deadline.
- **RBAC:** Role-based access control.
- **JTI:** JWT token identifier.
- **B2:** Backblaze B2 S3-compatible object-storage service.
- **Retention:** Time-based lifecycle and archival policy.
- **Study history:** Clinical history and patient information associated with a study.
- **ZIP ingestion:** Upload of a ZIP archive containing DICOM or converted image assets.
- **Serializable transaction:** Database isolation mode that prevents conflicting concurrent workflow writes.
- **CORS:** Cross-origin resource-sharing browser policy.
- **Audit correlation ID:** Identifier linking related log entries and requests.
- **Report version:** Immutable snapshot of report content at a point in the workflow.
