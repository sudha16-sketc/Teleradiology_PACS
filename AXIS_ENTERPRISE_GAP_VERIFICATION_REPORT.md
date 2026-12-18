# AXIS Enterprise Capability Gap Verification Report

**Audit date:** 2026-12-17

**Scope:** Read-only repository evidence audit across source code, Prisma schema, migrations, API controllers/services, Next.js routes, Docker and deployment configuration, tests, and documentation.

**Method:** No application code, configuration, dependencies, database state, or infrastructure was changed. Execution was limited to source inspection and non-destructive repository checks.

## A. Executive Summary

AXIS is a substantial teleradiology workflow platform rather than a simple DICOM upload prototype. It combines a Next.js web frontend, NestJS API, PostgreSQL, Redis, Orthanc, OHIF, local or S3-compatible storage, backup/retention tooling, and a Tauri desktop shell.

The 11 alleged gaps are not uniformly missing:

- AXIS is not cloud-only by architecture: Docker Compose and local setup documentation support a local deployment, and the desktop shell can target a local deployment.
- AXIS is not an enterprise packaged on-premise product: it lacks a complete backend installer, automated upgrade/DR procedures, sizing, and enterprise distribution packaging.
- AXIS has a local DICOM archive and DICOMweb infrastructure, but not a deployable hybrid PACS gateway or true DICOM C-STORE reception.
- AXIS has only AI job metadata and a monitor. It has no operational inference pipeline or ultrasound measurement automation.
- AXIS has significant clinical workflow/RIS-adjacent functionality, but not a complete RIS with appointments, radiology orders, scheduling, or billing.
- HL7 and FHIR integrations are not implemented.
- MIS exports and analytics exist, but billing, invoicing, payouts, and wallets do not.
- Existing RBAC and manager review are not equivalent to resident/faculty medical education workflows.
- Multiple hospital tenants exist, but white-label and reseller operations do not.
- Security controls are meaningful, but formal certification and completed VAPT are not proven.
- AXIS already has a public landing page and product FAQ, but it is not a complete marketing/sales website with a demo flow, sitemap/robots, blog, or testimonials.

## B. Project Architecture Baseline

### Applications

- Next.js 14 web application: `apps/web`
- NestJS 10 API: `apps/api`
- Tauri 2 Windows desktop shell: `apps/desktop`
- Shared TypeScript types: `packages/types`
- UI package: `packages/ui`

### Runtime

- PostgreSQL 16 with Prisma 5
- Redis 7.4 for sessions/cache
- Orthanc 1.12.6 for DICOM storage/DICOMweb
- OHIF 3.13 for image viewing
- Docker Compose for local infrastructure
- B2/S3-compatible object storage for backup and retention
- Resend for password-reset email
- RabbitMQ, Keycloak, and MinIO are declared in Docker Compose but not confirmed runtime dependencies of the application

### Authentication

- Local email/password authentication
- Approved/active account gate
- JWT `axis_session` cookie
- Redis-backed JTI session authority
- Four roles: `ADMIN`, `MANAGER`, `RADIOLOGIST`, `HOSPITAL`
- Resource-level hospital and radiologist assignment checks

### Major clinical workflow

- Hospital submits study metadata and files
- API validates and indexes studies
- Orthanc stores DICOM objects
- OHIF provides viewing
- Radiologists save drafts/sign reports
- Managers review/approve/deliver
- Hospitals accept or request changes
- Audit, notifications, analytics, corrections, retention, backup, and reconciliation are implemented

## C. Capability Verification Matrix

| No. | Capability | Alleged Gap | Actual Status | Evidence | Conclusion |
|---|---|---|---|---|---|
| 1 | Enterprise on-premise PACS | No packaged on-premise installer/guide | PARTIALLY IMPLEMENTED | Docker Compose, `.env.example`, setup docs, backup/retention operations | Local deployment is supported; enterprise packaged deployment is not |
| 2 | Hybrid PACS architecture | Cloud-only/no hospital gateway | PARTIALLY IMPLEMENTED | Local Orthanc/OHIF compose deployment and browser upload; DICOM server disabled; no sync/worker | Local foundation exists, but hybrid gateway/sync/offline is missing |
| 3 | AI ultrasound assistant | No operational AI assistant | MISSING | `AIJob` metadata, queue monitor, no inference provider/worker | Ultrasound measurement automation is not implemented |
| 4 | Voice dictation | No voice report dictation | MISSING | Rich text editors have no speech-recognition/audio integration | Radiologists cannot dictate into reports |
| 5 | RIS functionality | No complete RIS | PARTIALLY IMPLEMENTED | Patient/study/worklist/report data and workflows exist; no appointment/order/scheduling/billing | AXIS is workflow/PACS-adjacent, not a complete RIS |
| 6 | HL7/FHIR integration | No hospital interoperability | MISSING | No parser/resources/routes/integration engine | Only generic REST APIs exist |
| 7 | Billing and wallet | MIS exists but no commercial finance | MISSING | XLSX MIS export exists; no invoice/wallet/rate/payment models | No transactional billing or wallet |
| 8 | Medical college teaching mode | No education workflows | PARTIALLY IMPLEMENTED | Four-role RBAC and manager review exist; no resident/faculty/teaching models | General supervision exists, teaching mode does not |
| 9 | Partner/reseller program | No white-label/reseller | PARTIALLY IMPLEMENTED | Multiple hospital tenants exist; no partner branding/domain/billing/admin models | Tenant isolation exists, reseller operations do not |
| 10 | Compliance/certification | Pending compliance, no formal VAPT | EXTERNAL EVIDENCE REQUIRED | Security controls and audit/backup exist; no certificate or VAPT evidence | Controls are implemented; certification status is not verifiable |
| 11 | Public marketing website | App only/no marketing site | PARTIALLY IMPLEMENTED | Public Next.js landing, FAQ, product sections, login/register links | Public marketing exists, but it is not a complete sales site |

## D. Detailed Investigation of Each Capability

## GAP 1: Enterprise On-Premise PACS

### 1. Original claim

AXIS is Docker/web hosted and has no packaged on-premise installer or installation guide.

### 2. Relevant source files

- `docker-compose.yml`
- `.env.example`
- `README.md`
- `PROJECT_DOCUMENTATION.md`
- `apps/api/PRODUCTION_OPERATIONS.md`
- `apps/desktop/` and `docs/DESKTOP.md`
- `apps/api/PRODUCTION_OPERATIONS.md`
- `render.yaml`

### 3. Existing implementation

Docker Compose defines:

- PostgreSQL 16
- Redis 7.4
- RabbitMQ
- Orthanc
- Keycloak
- MinIO
- OHIF

The README provides clone, pnpm install, environment setup, Docker startup, database migration/seed, and application startup instructions. `PROJECT_DOCUMENTATION.md` includes a more detailed local Ubuntu/Docker setup guide.

The API and web are separate processes. Both can point to loopback/private-network infrastructure using environment variables. The DICOM, database, Redis, and viewer services can be run on local Docker infrastructure.

Backups and retention are implemented:

- LOCAL and B2 backup modes
- PostgreSQL dump/restore support
- Orthanc DICOM export support
- Checksum and verification records
- `BackupRun` history
- Manual recovery and retention controls

### 4. Actual workflow

An operator can:

1. Install Node, pnpm, and Docker.
2. Copy `.env.example`.
3. Start PostgreSQL, Redis, Orthanc, OHIF, and optionally auxiliary services.
4. Run Prisma migrations.
5. Start the API and web application.
6. Configure backups and retention.

There is no all-in-one backend package that performs these steps automatically.

### 5. API, database, infrastructure evidence

- API startup and environment validation: `apps/api/src/main.ts`, `apps/api/src/common/config/env-validation.ts`
- Database: `apps/api/prisma/schema.prisma`
- Backup: `apps/api/src/backup/`
- Local infrastructure: `docker-compose.yml`
- Orthanc: `infra/orthanc/orthanc.json`
- OHIF: `infra/ohif/`

### 6. Test evidence

- `apps/api/test/config-validation.e2e-spec.ts`
- `apps/api/test/backup-b2.e2e-spec.ts`
- `apps/api/test/retention-lifecycle.e2e-spec.ts`

These cover configuration and backup/retention logic, but do not prove an end-to-end installer or disaster-recovery deployment.

### 7. Missing components

- Packaged backend/server installer
- Windows/Linux enterprise installer with migration/bootstrap automation
- Automated upgrades and rollback
- Operator-specific hardware sizing
- Cluster/HA packaging
- Disaster-recovery runbook with proven restore drills
- Central license/subscription management
- Signed desktop installer; `docs/DESKTOP.md` says signing/updater remain incomplete

### 8. Final classification

**PARTIALLY IMPLEMENTED**

### 9. Confidence

**High**

## GAP 2: Hybrid PACS Architecture

### 1. Original claim

AXIS is cloud-only and lacks a local hospital gateway for DICOM reception and synchronization.

### 2. Relevant source files

- `docker-compose.yml`
- `infra/orthanc/orthanc.json`
- `infra/orthanc/orthanc.prod.json`
- `apps/api/src/dicom/dicom.controller.ts`
- `apps/api/src/dicom/dicom.service.ts`
- `apps/api/src/dicomweb/dicomweb.controller.ts`
- `apps/api/src/dicomweb/dicomweb.service.ts`
- `apps/api/src/dicom/dicom-image-converter.ts`

### 3. Existing implementation

AXIS can run Orthanc locally. It can:

- Store DICOM objects in Orthanc.
- Expose DICOMweb.
- Receive raw DICOM/ZIP/PNG/JPEG through an authenticated HTTP multipart API.
- Index the study, series, and instance hierarchy in PostgreSQL.
- Convert PNG/JPEG to DICOM-compatible content.

However, `DicomServerEnabled` is `false` in both Orthanc configurations. `DicomPort` is defined as 4242 but the DICOM server is disabled. STOW is disabled in the DICOMweb configuration:

- `EnableStow: false`
- DICOMweb WADO and QIDO are enabled

RabbitMQ is present in Docker Compose but no application AMQP client or queue worker was found.

### 4. Actual workflow

The current workflow is HTTP upload followed by Orthanc storage. It is not modal DICOM C-STORE reception or an offline synchronization gateway.

### 5. API and database evidence

- Upload API: `POST /api/dicom/ingest`
- Reingest API: `POST /api/dicom/reingest/:studyUid`
- DICOMweb proxy: `/api/dicom-web/*`
- Models: `Study`, `Series`, `Instance`

### 6. Infrastructure evidence

- `orthanc.json`/`orthanc.prod.json`: DICOM server disabled
- Docker orthanc volume: `orthanc_data`
- OHIF: DICOMweb client
- No hospital-side agent or synchronization service
- No bidirectional peer configuration or retry ledger

### 7. Missing components

- DICOM C-STORE receiver
- Modality AET routing
- Hospital-side gateway product
- Cloud synchronization queue
- Bidirectional sync
- Offline queue and replay
- Conflict resolution
- Network interruption retries
- C-STORE/MWL/DICOM DIMSE integration

### 8. Final classification

**PARTIALLY IMPLEMENTED**

The underlying local DICOM storage/viewer components exist. A deployable hybrid PACS is not implemented.

### 9. Confidence

**High**

## GAP 3: AI Ultrasound Assistant and Automated Measurements

### 1. Original claim

AXIS contains AI metadata but lacks an operational ultrasound assistant.

### 2. Relevant source files

- `apps/api/prisma/schema.prisma`
- `apps/api/src/ai/ai.controller.ts`
- `apps/api/src/ai/ai.service.ts`
- `apps/web/src/app/(dashboard)/settings/ai/page.tsx`
- `packages/types/src/ai.ts`

### 3. Existing implementation

The Prisma schema includes `AIJob` and task/status enums:

- Task types: anatomy detection, pathology screening, measurement, comparison
- States: queued, processing, completed, failed

The API only exposes:

- `GET /api/ai/jobs`
- `GET /api/ai/jobs/:id`

The web page is a read-only AI queue monitor.

### 4. Actual workflow

There is no create-job, submit-image, callback, worker, provider, or inference route. A job can only exist if it is seeded or inserted through some external/database mechanism. No repository code creates or updates AI jobs as part of study ingestion.

### 5. Database evidence

- `AIJob` stores study/series/SOP references, task type, status, JSON result, error, timestamps
- No measurement table
- No ultrasound-specific measurement model
- No result-to-report linkage

### 6. Test evidence

No AI inference or ultrasound test suite was found. Tests cover AI route authorization/data scoping only, not processing.

### 7. Missing components

- Inference worker or external provider integration
- Image extraction/normalization
- Ultrasound DICOM metadata handling
- Measurement detection and confidence values
- Structured measurement persistence
- Review/correction UI
- Automatic report population
- Human-over-automation safeguards

### 8. Final classification

**MISSING**

The AI-related foundation is present, but the capability itself is not.

### 9. Confidence

**High**

## GAP 4: Voice Dictation in Reporting

### 1. Original claim

AXIS has a rich report editor but no dictation.

### 2. Relevant source files

- `apps/web/src/components/report/ReportEditor.tsx`
- `apps/web/src/components/report/RichReportEditor.tsx`
- `apps/web/src/components/reading/ReportPanel.tsx`
- `apps/api/src/reports/reports.service.ts`

### 3. Existing implementation

The reporting UI includes text fields and rich HTML editing. It supports:

- Findings
- Impression
- Technique
- Comparison
- Recommendations
- Templates
- Critical-finding controls

### 4. Workflow evidence

Report text is entered with React inputs/contenteditable-style controls and saved through report API endpoints. No audio or speech functionality was found.

### 5. API/database evidence

- `PATCH /api/reports/:studyUid/draft`
- `POST /api/reports/:studyUid/sign`
- `Report.findings`
- `Report.impression`
- `Report.contentHtml`

No transcription or audio model was found.

### 6. Missing components

- Browser Speech Recognition/Web Speech integration
- Microphone recording permission UI
- Audio upload
- Backend transcription provider
- Interim/final transcription handling
- Field-specific transcription insertion
- Dictation review/correction

### 7. Final classification

**MISSING**

### 8. Confidence

**High**

## GAP 5: RIS Functionality

### 1. Original claim

AXIS allows study submission but lacks a complete RIS.

### 2. Relevant source files

- `apps/api/prisma/schema.prisma`
- `apps/api/src/studies/studies.service.ts`
- `apps/api/src/worklist/worklist.service.ts`
- `apps/api/src/reports/reports.service.ts`
- `apps/api/src/reviews/reviews.service.ts`
- `apps/web/src/app/(dashboard)/hospitals/submit/page.tsx`
- `apps/web/src/app/(dashboard)/worklist/page.tsx`
- `apps/web/src/app/(dashboard)/queue/page.tsx`

### 3. Existing implementation

AXIS includes:

- Patient records and demographics
- Hospital-scoped study submission
- Study accession and metadata
- Worklists
- Assignment history
- Priority and subspecialty
- Reporting
- Review/approval/delivery
- Correction workflows
- Audit and SLA tracking

Registration also collects organization, license number, and hospital linkage.

### 4. Missing RIS components

No meaningful implementation was found for:

- Appointments
- Modality scheduling
- Appointment check-in
- Radiology order entry
- Order/request status
- Order-to-procedure matching
- CPT/ICD-style procedure catalog
- Billing

The `accessionNumber` and study metadata are not evidence of a complete order-management system.

### 5. API/database evidence

Relevant models include `Patient`, `Study`, `WorklistItem`, `Assignment`, `Report`, and `ChangeRequest`. No `Appointment`, `RadiologyOrder`, `OrderItem`, `Charge`, or scheduling model exists.

### 6. Test evidence

Tests cover study submission, worklists, assignment, reporting, and workflow. No appointment/order/scheduling tests were found.

### 7. Final classification

**PARTIALLY IMPLEMENTED**

### 8. Confidence

**High**

## GAP 6: HL7 and FHIR Hospital Integration

### 1. Original claim

AXIS has no HL7 or FHIR integration.

### 2. Relevant source files

- `apps/api/src/`
- `apps/api/prisma/schema.prisma`
- `apps/web/src/app/documentation/DocumentationContent.tsx`
- `README.md`

### 3. Existing implementation

No source implementation was found for:

- HL7 v2 parsing
- ADT messages
- ORM messages
- ORU messages
- MLLP transport
- FHIR resources
- FHIR REST clients
- SMART authorization
- Integration engines
- DICOM modality worklist

The documentation explicitly identifies external HL7/FHIR transport as not implemented.

### 4. API evidence

AXIS provides generic REST endpoints for:

- Study submission
- Study lookup
- Reports
- Hospitals
- Notifications
- Audit

These are application APIs, not standards-based healthcare interoperability.

### 5. Database evidence

No HL7 segment, FHIR resource, order, diagnostic report, observation, or mapping model was found.

### 6. Missing components

- Inbound patient/order interfaces
- ADT and ORM support
- Outbound ORU/report delivery
- FHIR `Patient`, `ServiceRequest`, `DiagnosticReport`, and `Observation`
- Mapping/version management
- Interface acknowledgments and retries
- Dead-letter and reconciliation processing

### 7. Final classification

**MISSING**

### 8. Confidence

**High**

## GAP 7: Teleradiology Billing and Wallet

### 1. Original claim

AXIS has MIS/Excel exports but no complete billing and wallet system.

### 2. Relevant source files

- `apps/api/src/analytics/analytics.controller.ts`
- `apps/api/src/analytics/mis-report.service.ts`
- `apps/api/src/analytics/analytics.service.ts`
- `apps/web/src/app/(dashboard)/analytics/page.tsx`
- `apps/api/prisma/schema.prisma`

### 3. Existing implementation

AXIS exports a role-scoped Excel MIS report containing:

- Hospital/site
- Patient and study fields
- Modality
- Image count
- Status and priority
- Assignment/report/audit fields
- Turnaround time

This is reporting, not financial settlement.

### 4. Missing components

No meaningful implementation was found for:

- Client/hospital contracts or rate cards
- Per-study/modality pricing
- Radiologist fee calculation
- Invoices
- Credit/debit notes
- Payment records
- Outstanding balances
- Wallet balances
- Wallet transactions
- Payouts
- Payment gateways
- Financial ledger
- Tax/GST calculations

No corresponding Prisma models or API controllers were found.

### 5. Final classification

**MISSING**

### 6. Confidence

**High**

## GAP 8: Medical College and Teaching Mode

### 1. Original claim

AXIS has four roles and lacks medical-college workflows.

### 2. Relevant source files

- `apps/api/prisma/schema.prisma`
- `apps/api/src/auth/`
- `apps/api/src/worklist/worklist.service.ts`
- `apps/api/src/reports/reports.service.ts`
- `apps/api/src/reviews/reviews.service.ts`
- `apps/api/src/corrections/corrections.service.ts`

### 3. Existing implementation

The system provides:

- `RADIOLOGIST` assignment
- Manager/radiologist study workflows
- Report draft/signoff
- Manager review/approval
- Correction requests
- Audit trails
- Report version history

These capabilities are not role-specific medical education features, but they could support a basic supervision pattern.

### 4. Missing components

- `RESIDENT` and `FACULTY` role types
- Resident assignment
- Faculty supervision
- Required co-signature
- Resident/faculty multi-level review
- Teaching-file creation and search
- Case anonymization
- Case library/curriculum
- Educational annotations
- Resident feedback and grading
- Training progress reporting

### 5. Final classification

**PARTIALLY IMPLEMENTED**

Only generic assignment, review, version, and audit foundations are available.

### 6. Confidence

**High**

## GAP 9: Partner and Reseller Program

### 1. Original claim

AXIS has no white-label or reseller functionality.

### 2. Relevant source files

- `apps/api/prisma/schema.prisma`
- `apps/api/src/hospitals/hospitals.service.ts`
- `apps/api/src/company/company.service.ts`
- `apps/api/src/users/users.service.ts`
- `apps/web/src/app/(dashboard)/settings/company/page.tsx`
- `apps/web/src/app/(dashboard)/settings/hospital/page.tsx`

### 3. Existing implementation

The database supports multiple hospitals and hospital-scoped users/studies. Hospital records include name, code, address, phone, timezone, and active status.

User/admin workflows support:

- Hospital creation
- Hospital-scoped registration
- Hospital-scoped studies
- Tenant-like data scoping
- Redis cache namespace by tenant/hospital

### 4. White-label/reseller gaps

No evidence was found for:

- Partner/reseller account model
- Reseller-to-hospital provisioning
- Tenant-specific subdomain/custom domain
- Tenant-specific logos/themes
- White-label report branding by hospital
- Tenant-specific subscription
- Usage metering
- Partner-specific revenue and billing
- Centralized partner administration

`CompanySettings` is a singleton organization profile used for report footer content. It is not a tenant branding system.

### 5. Final classification

**PARTIALLY IMPLEMENTED**

AXIS has ordinary multi-hospital tenancy; it does not have a reseller product.

### 6. Confidence

**High**

## GAP 10: Healthcare Compliance and Certifications

### 1. Original claim

AXIS has pending compliance reviews and no verified formal certification/VAPT.

### 2. Relevant source files

- `apps/api/SECURITY.md`
- `apps/api/PRODUCTION_OPERATIONS.md`
- `apps/api/src/common/security/security-headers.middleware.ts`
- `apps/api/src/auth/auth.guard.ts`
- `apps/api/src/auth/roles.guard.ts`
- `apps/api/src/audit/audit.service.ts`
- `apps/api/src/backup/`
- `apps/api/src/retention/`
- `apps/web/src/app/documentation/DocumentationContent.tsx`

### 3. Existing implementation

AXIS has meaningful technical controls:

- Password hashing
- JWT/session validation
- Redis-backed session revocation
- Role and resource-level authorization
- Security headers
- CORS and validation
- Correlation and audit logs
- Password reset controls
- DICOM proxy filtering
- Upload limits/signature checks
- Backup, restore, retention, and legal holds
- HTTPS guidance

Data at rest is primarily the responsibility of PostgreSQL, Orthanc, Redis, filesystem, and cloud/object-storage deployment. The repository does not itself establish disk/database encryption or key management.

### 4. Formal evidence gaps

No formal evidence was found for:

- CERT-In VAPT report
- ISO 13485 certificate
- CDSCO registration/authorization
- HIPAA certification
- CE marking evidence
- Independent penetration test
- SBOM
- Signed SAST/DAST/dependency scan reports
- Compliance policy evidence
- Disaster-recovery test certificate

AXIS documentation explicitly says the repository does not establish regulatory compliance and requires independent review.

### 5. Final classification

**EXTERNAL EVIDENCE REQUIRED**

Technical security controls are **PARTIALLY IMPLEMENTED**, but certification status cannot be established from code.

### 6. Confidence

**High** in the absence of evidence; formal status remains external

## GAP 11: Public Marketing Website

### 1. Original claim

AXIS only has an application and lacks a public marketing website.

### 2. Relevant source files

- `apps/web/src/app/page.tsx`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/components/landing/`
- `apps/web/src/components/landing/FaqSection.tsx`
- `apps/web/src/components/landing/CtaSection.tsx`
- `apps/web/src/components/landing/Footer.tsx`
- `apps/web/src/lib/site-config.ts`

### 3. Existing implementation

The public `/` route is an actual marketing landing page containing:

- Navigation
- Hero
- Trust/problem/solution
- Features
- DICOM section
- Reporting section
- Workflow
- Role descriptions
- Security
- Backup/retention
- Metrics
- FAQ
- CTA to login/register
- Footer and optional support contact

It includes basic Next.js metadata for title and description.

### 4. Missing marketing components

No evidence was found for:

- Demo request form
- Lead capture backend
- Blog/news
- Testimonials
- Customer logos
- Dedicated About/Contact pages
- Sitemap
- Robots configuration
- Open Graph/Twitter metadata
- Structured schema/SEO landing variants

The CTA is access-request navigation, not a completed demo request workflow.

### 5. Final classification

**PARTIALLY IMPLEMENTED**

AXIS already has a public marketing landing website. The claim that there is no public website is inaccurate.

### 6. Confidence

**High**

## E. Evidence and Source References

### Architecture and deployment

- `package.json`
- `pnpm-workspace.yaml`
- `docker-compose.yml`
- `render.yaml`
- `apps/api/package.json`
- `apps/web/package.json`
- `apps/desktop/package.json`
- `apps/desktop/src-tauri/tauri.conf.json`
- `docs/DESKTOP.md`

### DICOM and imaging

- `infra/orthanc/orthanc.json`
- `infra/orthanc/orthanc.prod.json`
- `infra/ohif/app-config.js`
- `apps/api/src/dicom/dicom.controller.ts`
- `apps/api/src/dicom/dicom.service.ts`
- `apps/api/src/dicom/dicom-image-converter.ts`
- `apps/api/src/dicomweb/dicomweb.controller.ts`
- `apps/api/src/dicomweb/dicomweb.service.ts`
- `apps/web/src/components/reading/OHIFViewer.tsx`

### Database

- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/`

Key evidence includes `Hospital`, `Patient`, `Study`, `Series`, `Instance`, `Report`, `ReportVersion`, `AIJob`, `WorklistItem`, `Assignment`, `ChangeRequest`, `AuditLog`, `BackupRun`, `StudyRetention`, and `ManualDeletionArchive`.

### AI

- `apps/api/src/ai/ai.controller.ts`
- `apps/api/src/ai/ai.service.ts`
- `apps/web/src/app/(dashboard)/settings/ai/page.tsx`
- `packages/types/src/ai.ts`

### Voice/reporting

- `apps/web/src/components/report/ReportEditor.tsx`
- `apps/web/src/components/report/RichReportEditor.tsx`
- `apps/api/src/reports/reports.service.ts`

### RIS/workflow

- `apps/api/src/studies/studies.service.ts`
- `apps/api/src/worklist/worklist.service.ts`
- `apps/api/src/reports/reports.service.ts`
- `apps/api/src/reviews/reviews.service.ts`
- `apps/api/src/corrections/corrections.service.ts`

### Analytics/financial

- `apps/api/src/analytics/analytics.controller.ts`
- `apps/api/src/analytics/mis-report.service.ts`
- `apps/web/src/app/(dashboard)/analytics/page.tsx`

### Multi-tenancy/branding

- `apps/api/src/hospitals/hospitals.service.ts`
- `apps/api/src/company/company.service.ts`
- `apps/api/prisma/schema.prisma`

### Security/compliance

- `apps/api/SECURITY.md`
- `apps/api/PRODUCTION_OPERATIONS.md`
- `apps/api/src/common/security/`
- `apps/api/src/auth/`
- `apps/api/src/audit/audit.service.ts`

### Marketing

- `apps/web/src/app/page.tsx`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/components/landing/`
- `apps/web/src/lib/site-config.ts`

### Tests

- `apps/api/test/`
- `apps/web/src/**/*.test.ts`
- `apps/web/src/**/*.test.tsx`

Test execution in this environment was blocked during the previous verification by a pnpm store `EPERM`, so test presence is stronger evidence than observed successful execution.

## F. Corrected Gap Analysis

| Capability | Initially Claimed Missing | Actually Missing | Already Available | Remaining Gap |
|---|---|---|---:|---|
| Enterprise on-premise PACS | Packaged installer/guide | Complete enterprise installer/upgrade/HA/DR productization | Docker Compose, local setup docs, env template, backup/retention | Packaging, sizing, upgrade, DR drills |
| Hybrid PACS | Local gateway and cloud sync | Hybrid gateway, C-STORE, sync, offline queue | Local Orthanc/OHIF, HTTP DICOM upload, DICOMweb view | Bidirectional gateway and synchronization |
| AI ultrasound | Operational assistant | Entire inference pipeline and measurements | Job model, queue/status/UI, ultrasound modality enum | Worker/provider/model/image/measurement/report integration |
| Voice dictation | Voice dictation | Speech and transcription integration | Rich report editor | Microphone, transcription, field insertion |
| RIS | Complete RIS | Scheduling, orders, billing, full registration/order workflow | Patient/study, worklists, priority, assignment, reporting | Full RIS order and scheduling modules |
| HL7/FHIR | Hospital integration | Standards-based interoperability | Generic REST APIs | HL7/FHIR adapters and acknowledgments |
| Billing/wallet | Billing and wallets | Pricing, ledger, invoices, payments, wallets, payouts | MIS and financial analytics/export | Full billing and settlement system |
| Medical college | Resident/faculty workflows | Teaching roles, supervised co-sign, case library | Assignment, review, versioning, audit | Medical-education domain workflows |
| Reseller program | White-label/reseller | Partner/tenant provisioning, branding, subscriptions | Multi-hospital tenant isolation | Reseller and partner productization |
| Compliance | External certification/VAPT | Formal certification evidence and completed external audit | Security controls, audit, backup, policy documentation | Independent VAPT/compliance and certification |
| Marketing website | Public marketing site | Demo/lead capture, blog, sitemap/robots, testimonials | Public landing page, product content, FAQ, CTA | Full sales/marketing website |

## G. Enterprise Readiness Assessment

### On-premise readiness

**Technically supported, not enterprise-ready.**

Docker Compose and setup documentation make local deployment feasible. The desktop shell can target a local web deployment. Missing pieces are enterprise packaging, sizing, upgrade automation, high availability, and proven DR.

### Hybrid deployment readiness

**Partially supported.**

Local Orthanc/OHIF and authenticated HTTP ingest provide a local foundation. C-STORE, STOW gateway, local queueing, and cloud synchronization are not implemented.

### PACS capabilities

**Partially/strong workflow PACS foundation.**

DICOM storage, hierarchy, viewing, worklists, reporting, reconciliation, and availability checks are substantial. It should not yet be treated as a complete modality-neutral enterprise PACS with DIMSE reception, MWL, bidirectional synchronization, and DICOM archive administration.

### RIS capabilities

**Partial RIS/workflow, not complete RIS.**

It handles patient/study identity, assignments, worklists, reporting, and delivery. Scheduling, radiology orders, procedure catalogs, and billing are missing.

### AI capabilities

**Job metadata only.**

No operational inference pipeline or ultrasound feature exists.

### Voice dictation

**Missing.**

### Hospital interoperability

**Missing.**

Generic REST is present, but HL7/FHIR/DICOM-network interoperability is not complete.

### Financial operations

**Reporting only.**

MIS and TAT data are available, but no billing ledger or wallet.

### Medical education

**Basic review foundation only.**

### Multi-tenancy and white-labeling

**Hospital multi-tenancy present; reseller capability absent.**

### Security and compliance

**Meaningful controls, no verified formal compliance.**

### Public web presence

**Public landing and FAQ present; lead-generation and SEO completeness incomplete.**

## H. Recommended Development Roadmap

### Critical infrastructure requirements

1. Add a supported on-premises topology and hardware sizing guide.
2. Package API, web, Orthanc, PostgreSQL, Redis, and OHIF deployment with automated migration/bootstrap.
3. Add signed desktop packaging, signed updates, and enterprise deployment automation.
4. Document backup, restore, upgrade, rollback, and disaster-recovery procedures.
5. Create HA/high-availability guidance and test it.

### Core PACS/RIS enhancements

1. Enable C-STORE and define DIMSE DICOM routing.
2. Add modality worklist or radiology order ingestion.
3. Add appointment and scheduling models/UI.
4. Add order/workflow identity and accession reconciliation.
5. Add an enterprise gateway or DICOM synchronization agent.
6. Add offline queueing and retry/reconciliation.

### AI and automation

1. Design and implement an explicit AI job producer/worker.
2. Add provider/model configuration and DICOM image retrieval.
3. Add ultrasound measurement extraction and structured result models.
4. Add AI review and report-population workflows.
5. Add model validation, audit, confidence, and human-approval controls.

### Hospital interoperability

1. Implement HL7 v2 ADT/ORM/ORU adapters and acknowledgments.
2. Implement FHIR `Patient`, `ServiceRequest`, `DiagnosticReport`, and `Observation`.
3. Add interface monitoring, retries, mappings, and reconciliation.

### Enterprise commercial features

1. Implement rate cards and modality/client pricing.
2. Implement invoices and payment/credit ledgers.
3. Implement radiologist payouts.
4. Implement prepaid wallets and transactions.
5. Add partner/reseller tenants and provisioning.
6. Add tenant branding/domains and subscription usage.

### Compliance and security

1. Commission and retain independent VAPT.
2. Add SBOM and dependency/SAST/DAST scanning.
3. Complete disaster-recovery validation.
4. Establish encryption-at-rest/key-management evidence.
5. Complete formal clinical, data protection, and regulatory gap assessments.
6. Obtain only the certifications and regulatory approvals that are applicable and externally verified.

### Marketing and business development

1. Add sitemap and robots configuration.
2. Add Open Graph/structured metadata.
3. Add a demo-request form and backend.
4. Add dedicated Contact/About/Customer pages.
5. Add blog/news and testimonial management.
6. Separate public marketing deployment from protected application routes if needed.

## I. Final Verdict

### 1. Is AXIS genuinely cloud-only?

**No.** Docker Compose and local setup documentation support a self-hosted/local deployment. It is not dependent on public cloud authentication or object storage for the core local stack, although S3/B2 and external email are optional integrations.

### 2. Can AXIS currently be deployed on-premise?

**Yes, at local/self-hosted technical foundation level.** A hospital or operator can run PostgreSQL, Redis, Orthanc, OHIF, API, and web locally. It is not yet a complete enterprise on-premise product because packaging, sizing, upgrade, and DR automation are incomplete.

### 3. Does AXIS have the technical foundation for hybrid PACS?

**Partially.** It has local DICOM storage and a DICOMweb viewer. It lacks C-STORE reception, gateway synchronization, offline queues, retries, and bidirectional synchronization.

### 4. Does AXIS have an operational AI inference pipeline?

**No.** Only AI job metadata and queue monitoring exist.

### 5. Does AXIS support ultrasound measurement automation?

**No.** The `US` modality and measurement task enum exist, but no ultrasound processing or measurement extraction exists.

### 6. Can radiologists dictate reports using voice?

**No.** No microphone, speech recognition, transcription, or field insertion workflow was found.

### 7. Does AXIS have a functional RIS?

**Only partially.** It has patient/study data and clinical workflow, but no complete order/scheduling/billing RIS.

### 8. Does AXIS support HL7 or FHIR?

**No.** Generic REST APIs are implemented, but standards-based hospital interoperability is absent.

### 9. Does AXIS have transactional billing and wallet functionality?

**No.** MIS and Excel reporting exist, but no wallet, ledger, invoice, payment, or payout system exists.

### 10. Does AXIS support medical college workflows?

**No complete support.** Basic assignment and managerial supervision provide a foundation, but resident/faculty roles and teaching workflows are absent.

### 11. Does AXIS support white-labeling and reseller operations?

**No.** Multi-hospital isolation exists, but partner, domain, branding, subscription, and reseller administration do not.

### 12. Are formal healthcare certifications verified?

**No.** Certification and VAPT status is externally unverified.

### 13. Does AXIS have a public marketing website?

**Yes, partially.** It has a real public Next.js landing page with product information, FAQ, role descriptions, security/backup content, and sign-in/request-access calls. It does not include a complete demo/lead-generation/sales SEO implementation.
