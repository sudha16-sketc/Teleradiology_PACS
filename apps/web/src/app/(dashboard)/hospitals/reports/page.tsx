"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Report, StudyStatus } from "@axis/types";
import {
  Search,
  Download,
  RefreshCw,
  Eye,
  Loader2,
  Check,
  Printer,
} from "lucide-react";
import { clsx } from "clsx";
import { apiClient } from "@/lib/api-client";
import { apiUrl } from "@/lib/platform";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { StudyImageCount } from "@/components/study/StudyImageCount";
import { StudyTAT } from "@/components/study/StudyTAT";

interface HospitalReportsEnvelope {
  data: Report[];
}

export default function HospitalReportsPage() {
  const [search, setSearch] = useState("");
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const router = useRouter();

  const load = async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const res = await apiClient.get<HospitalReportsEnvelope>("/reports/hospital");
      setReports(res.data ?? []);
    } catch (e) {
      console.error("Failed to load hospital reports", e);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!search) return reports;
    const q = search.toLowerCase();
    return reports.filter(
      (r) =>
        r.study?.patient?.displayName?.toLowerCase().includes(q) ||
        r.id?.toLowerCase().includes(q) ||
        r.study?.accessionNumber?.toLowerCase().includes(q),
    );
  }, [search, reports]);

  const downloadReport = (
    studyUid: string,
    accessionNumber: string,
    format: "pdf" | "docx",
  ) => {
    const a = document.createElement("a");
    a.href = apiUrl(`/reports/hospital/${encodeURIComponent(studyUid)}/${format}`);
    a.download = `report-${accessionNumber}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const acceptReport = async (studyUid: string) => {
    if (busyUid) return;
    setBusyUid(studyUid);
    setNotice(null);
    try {
      await apiClient.post(`/studies/${encodeURIComponent(studyUid)}/accept`);
      setNotice({ kind: "success", text: "Report accepted." });
      await load();
    } catch (e) {
      setNotice({
        kind: "error",
        text: (e as { message?: string }).message ?? "Unable to accept this report.",
      });
    } finally {
      setBusyUid(null);
    }
  };

  if (hasError) {
    return (
      <ErrorState
        title="Failed to load reports"
        description="Unable to fetch finalized reports. Please try again."
        onRetry={() => load()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text-primary">
            Received Reports
          </h1>
          <p className="text-sm text-text-muted">
            View and download radiology reports delivered to your hospital
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text-primary"
        >
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {notice && (
        <div
          role={notice.kind === "error" ? "alert" : "status"}
          className={`rounded-md border px-3 py-2 text-sm ${
            notice.kind === "error"
              ? "border-error/30 bg-error/10 text-error"
              : "border-success/30 bg-success/10 text-success"
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <input
            type="text"
            placeholder="Search patient or accession..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-border bg-surface pl-9 pr-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {isLoading ? (
        <SkeletonTable rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No received reports"
          description="Radiology reports delivered to your hospital will appear here."
        />
      ) : (
        <div className="rounded-md border border-border">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-text-muted">
                  <th className="px-4 py-2.5 font-medium">Patient</th>
                  <th className="px-4 py-2.5 font-medium">Study</th>
                  <th className="px-4 py-2.5 font-medium">Accession</th>
                  <th className="px-4 py-2.5 font-medium">Modality</th>
                  <th className="px-4 py-2.5 font-medium">Images</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Author</th>
                  <th className="px-4 py-2.5 font-medium">Signed Off</th>
                  <th className="px-4 py-2.5 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-border last:border-b-0 hover:bg-surface-raised/50"
                  >
                    <td className="px-4 py-2.5 font-medium text-text-primary">
                      <div>{r.study?.patient?.displayName ?? "—"}</div>
                      <div className="text-xs font-normal text-text-muted">
                        Gender: {r.study?.patient?.gender ?? "—"}
                      </div>
                      <div className="text-xs font-normal text-text-muted">
                        <StudyTAT minutes={r.study?.tatMinutes} label />
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {r.study?.studyDescription || "—"}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-text-muted">
                      {r.study?.accessionNumber}
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {r.study?.modality}
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {r.study ? (
                        <StudyImageCount
                          seriesCount={r.study.seriesCount}
                          instanceCount={r.study.instanceCount}
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge
                        status={(r.study?.status ?? "MANAGER_APPROVED") as StudyStatus}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {r.author?.displayName ?? "—"}
                    </td>
                    <td className="px-4 py-2.5 text-text-muted">
                      {r.signedOffAt
                        ? new Date(r.signedOffAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() =>
                            downloadReport(
                              r.study?.studyInstanceUid ?? "",
                              r.study?.accessionNumber ?? "",
                              "pdf",
                            )
                          }
                          className={clsx(
                            "flex items-center gap-1 rounded bg-accent/10 px-2 py-1 text-xs font-medium text-accent hover:bg-accent/20",
                          )}
                        >
                          <Download size={12} />
                          PDF
                        </button>
                        <button
                          onClick={() =>
                            downloadReport(
                              r.study?.studyInstanceUid ?? "",
                              r.study?.accessionNumber ?? "",
                              "docx",
                            )
                          }
                          className="flex items-center gap-1 rounded bg-accent/10 px-2 py-1 text-xs font-medium text-accent hover:bg-accent/20"
                        >
                          <Download size={12} />
                          DOCX
                        </button>
                        {/*
                          Print is offered alongside the PDF, not instead of it.
                          The PDF is the filed artefact; this is for a hospital
                          that wants the same report on paper immediately, and
                          it reads the same authorised report over the same
                          endpoint permissions.
                        */}
                        <a
                          href={`/reports/print/${encodeURIComponent(r.study?.studyInstanceUid ?? "")}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open a print-optimised view"
                          className={clsx(
                            "flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-xs font-medium text-text-primary hover:bg-surface-raised",
                          )}
                        >
                          <Printer size={12} />
                          Print
                        </a>
                        <button
                          onClick={() =>
                            router.push(`/hospitals/reports/${r.study?.studyInstanceUid}`)
                          }
                          className={clsx(
                            "flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 text-xs font-medium text-text-primary hover:bg-surface-raised",
                          )}
                        >
                          <Eye size={12} />
                          Review
                        </button>
                        {r.study?.status === "HOSPITAL_REVIEW" && (
                          <button
                            onClick={() =>
                              acceptReport(r.study?.studyInstanceUid ?? "")
                            }
                            disabled={busyUid !== null}
                            className={clsx(
                              "flex items-center gap-1 rounded bg-success px-2 py-1 text-xs font-medium text-white hover:bg-success/90 disabled:cursor-not-allowed disabled:opacity-50",
                            )}
                          >
                            {busyUid === r.study?.studyInstanceUid ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Check size={12} />
                            )}
                            Accept
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
