"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";

interface SharedReport {
  expiresAt: string;
  study: {
    studyDate: string;
    modality: string;
    bodyPart: string;
    studyDescription: string;
    hospitalName: string;
  };
  report: {
    version: number;
    signedOffAt: string | null;
    authorName: string;
    clinicalHistory: string;
    technique: string;
    comparison: string;
    findings: string;
    impression: string;
    recommendations: string;
    criticalFinding: boolean;
    reportBody: string;
  };
}

function Section({ label, children }: { label: string; children: string }) {
  if (!children.trim()) return null;
  return (
    <section className="border-t border-border pt-4">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
        {label}
      </h2>
      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-primary">
        {children}
      </p>
    </section>
  );
}

export function SharedReportViewer() {
  const [report, setReport] = useState<SharedReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = window.location.hash.slice(1);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
    if (!token) {
      setLoading(false);
      return;
    }

    void apiClient
      .get<{ data: SharedReport }>("/reports/shared", {
        headers: { "x-report-share-token": token },
        cache: "no-store",
      })
      .then((response) => setReport(response.data))
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 p-6">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (!report) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <ErrorState
          title="Shared report unavailable"
          description="This link is invalid, expired, revoked, or no longer refers to the current finalized report."
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <article className="rounded-lg border border-border bg-surface p-6 shadow-sm sm:p-8">
        <header className="border-b border-border pb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Read-only shared report
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold text-text-primary">
            {report.study.studyDescription || "Radiology Report"}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {report.study.modality} · {report.study.bodyPart} ·{" "}
            {new Date(report.study.studyDate).toLocaleDateString()}
          </p>
          <p className="mt-1 text-sm text-text-muted">
            {report.study.hospitalName}
          </p>
          <p className="mt-3 text-xs text-text-muted">
            Report by {report.report.authorName}
            {report.report.signedOffAt
              ? ` · Signed off ${new Date(report.report.signedOffAt).toLocaleString()}`
              : ""}
            {" · "}Version {report.report.version}
          </p>
        </header>

        {report.report.criticalFinding && (
          <div className="mt-5 rounded-md border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-semibold text-warning">
            Critical finding
          </div>
        )}

        <div className="mt-5 flex flex-col gap-4">
          <Section label="Clinical History">
            {report.report.clinicalHistory}
          </Section>
          <Section label="Technique">{report.report.technique}</Section>
          <Section label="Comparison">{report.report.comparison}</Section>
          {report.report.reportBody ? (
            <Section label="Report">{report.report.reportBody}</Section>
          ) : (
            <>
              <Section label="Findings">{report.report.findings}</Section>
              <Section label="Impression">{report.report.impression}</Section>
              <Section label="Recommendations">
                {report.report.recommendations}
              </Section>
            </>
          )}
        </div>
        <footer className="mt-6 border-t border-border pt-4 text-xs text-text-muted">
          This read-only link expires{" "}
          {new Date(report.expiresAt).toLocaleString()}. It does not provide
          access to DICOM images or other study records.
        </footer>
      </article>
    </main>
  );
}
