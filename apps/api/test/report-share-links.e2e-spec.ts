import 'reflect-metadata';
import { createHash } from 'crypto';
import request from 'supertest';
import { createTestApp } from './app-bootstrap.js';
import { loginAgent, prisma, USERS } from './helpers.js';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let server: any;
let managerAgent: any;
let hospitalAgent: any;
let otherHospitalAgent: any;
let studyId: string;
let studyUid: string;
let patientId: string;
let reportId: string;
let radiologistId: string;
let initialShareToken: string;

beforeAll(async () => {
  const built = await createTestApp();
  app = built.app;
  server = built.server;
  managerAgent = await loginAgent(server, USERS.MANAGER);
  hospitalAgent = await loginAgent(server, USERS.H_CGH);
  otherHospitalAgent = await loginAgent(server, USERS.H_MMC);
  radiologistId = (
    await prisma.user.findUniqueOrThrow({ where: { email: USERS.RAD1.email } })
  ).id;

  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  const patient = await prisma.patient.create({
    data: {
      patientId: `P-SHARE-${suffix}`,
      displayName: 'Share Link Patient',
      hospitalId: 'hosp-001',
      gender: 'U',
    },
  });
  patientId = patient.id;
  studyUid = `1.2.826.0.1.3680043.9.SHARE.${suffix}`;
  const study = await prisma.study.create({
    data: {
      studyInstanceUid: studyUid,
      accessionNumber: `AX-SHARE-${suffix}`,
      patientId: patient.id,
      hospitalId: 'hosp-001',
      studyDate: new Date('2025-01-01T00:00:00.000Z'),
      modality: 'CT',
      bodyPart: 'CHEST',
      status: 'DELIVERED_TO_HOSPITAL',
      assignedRadiologistId: radiologistId,
      orthancStudyId: `orth-${studyUid}`,
      orthancPatientId: `orthp-${studyUid}`,
    },
  });
  studyId = study.id;

  const report = await prisma.report.create({
    data: {
      studyId,
      authorId: radiologistId,
      status: 'SIGNED',
      version: 1,
      clinicalHistory: 'Cough for three days',
      findings: 'No acute findings',
      impression: 'Normal chest CT',
      technique: 'CT chest',
      comparison: 'None',
      recommendations: '',
      contentHtml: '<p>Final report text</p><script>alert(1)</script>',
      signedOffBy: radiologistId,
      signedOffAt: new Date('2025-01-02T00:00:00.000Z'),
      contentHash: 'report-share-test',
    },
  });
  reportId = report.id;

  await prisma.deliveryAttempt.create({
    data: {
      studyId,
      reportId,
      hospitalId: 'hosp-001',
      status: 'COMPLETED',
      attemptNumber: 1,
      deliveredAt: new Date('2025-01-03T00:00:00.000Z'),
    },
  });
});

afterAll(async () => {
  const links = await prisma.reportShareLink
    .findMany({ where: { reportId }, select: { id: true } })
    .catch(() => []);
  if (links.length) {
    await prisma.auditLog
      .deleteMany({
        where: {
          resourceId: { in: links.map((link) => link.id) },
          action: { in: ['REPORT_SHARE_CREATED', 'REPORT_SHARE_REVOKED'] },
        },
      })
      .catch(() => undefined);
  }
  await prisma.reportShareLink.deleteMany({ where: { reportId } }).catch(() => undefined);
  await prisma.deliveryAttempt.deleteMany({ where: { studyId } }).catch(() => undefined);
  await prisma.report.deleteMany({ where: { studyId } }).catch(() => undefined);
  await prisma.study.delete({ where: { id: studyId } }).catch(() => undefined);
  if (patientId) await prisma.patient.delete({ where: { id: patientId } }).catch(() => undefined);
  await prisma.$disconnect();
  await app.close();
});

describe('Report share links', () => {
  it('creates a hashed, expiring link and serves only a sanitized read-only report', async () => {
    const created = await hospitalAgent
      .post(`/api/reports/${studyUid}/share-links`)
      .send({ expiresInHours: 24 })
      .expect(201);
    const { id, token, expiresAt } = created.body.data;
    initialShareToken = token;

    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());
    const stored = await prisma.reportShareLink.findUniqueOrThrow({ where: { id } });
    expect(stored.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(stored.tokenHash).not.toBe(token);

    const response = await request(server)
      .get('/api/reports/shared')
      .set('x-report-share-token', token)
      .expect(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['x-robots-tag']).toContain('noindex');
    expect(response.body.data.study).not.toHaveProperty('studyInstanceUid');
    expect(response.body.data.study).not.toHaveProperty('patientId');
    expect(response.body.data.report).not.toHaveProperty('contentHtml');
    expect(response.body.data.report.reportBody).toContain('Final report text');
    expect(response.body.data.report.reportBody).not.toContain('alert(1)');

    const access = await prisma.reportShareLink.findUniqueOrThrow({ where: { id } });
    expect(access.accessCount).toBe(1);
    const audit = await prisma.auditLog.findFirst({
      where: { resourceId: id, action: 'REPORT_SHARE_CREATED' },
    });
    expect(audit).toBeTruthy();
  });

  it('enforces hospital ownership, expiry, revocation, and finalized-version scope', async () => {
    await otherHospitalAgent
      .post(`/api/reports/${studyUid}/share-links`)
      .send({ expiresInHours: 24 })
      .expect(403);
    await hospitalAgent
      .post(`/api/reports/${studyUid}/share-links`)
      .send({ expiresInHours: 169 })
      .expect(400);

    const expiring = await managerAgent
      .post(`/api/reports/${studyUid}/share-links`)
      .send({ expiresInHours: 1 })
      .expect(201);
    await prisma.reportShareLink.update({
      where: { id: expiring.body.data.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await request(server)
      .get('/api/reports/shared')
      .set('x-report-share-token', expiring.body.data.token)
      .expect(404);

    const revoked = await managerAgent
      .post(`/api/reports/${studyUid}/share-links`)
      .send({ expiresInHours: 24 })
      .expect(201);
    await managerAgent
      .delete(`/api/reports/${studyUid}/share-links/${revoked.body.data.id}`)
      .expect(200);
    await request(server)
      .get('/api/reports/shared')
      .set('x-report-share-token', revoked.body.data.token)
      .expect(404);

    for (let index = 0; index < 3; index += 1) {
      await managerAgent
        .post(`/api/reports/${studyUid}/share-links`)
        .send({ expiresInHours: 24 })
        .expect(201);
    }
    const concurrentCreates = await Promise.all([
      managerAgent
        .post(`/api/reports/${studyUid}/share-links`)
        .send({ expiresInHours: 24 }),
      managerAgent
        .post(`/api/reports/${studyUid}/share-links`)
        .send({ expiresInHours: 24 }),
    ]);
    expect(concurrentCreates.map((response: any) => response.status).sort()).toEqual([
      201,
      409,
    ]);

    await prisma.report.create({
      data: {
        studyId,
        authorId: radiologistId,
        status: 'DRAFT',
        version: 2,
        contentHash: 'newer-draft',
      },
    });
    const links = await managerAgent
      .get(`/api/reports/${studyUid}/share-links`)
      .expect(200);
    expect(
      links.body.data
        .filter((link: any) => link.report.version === 1)
        .every((link: any) => link.isCurrentReport === false),
    ).toBe(true);
    await request(server)
      .get('/api/reports/shared')
      .set('x-report-share-token', initialShareToken)
      .expect(404);
    const stillCurrent = await managerAgent
      .post(`/api/reports/${studyUid}/share-links`)
      .send({ expiresInHours: 24 })
      .expect(409);
    expect(stillCurrent.body.message).toContain('finalized report');
  });
});
