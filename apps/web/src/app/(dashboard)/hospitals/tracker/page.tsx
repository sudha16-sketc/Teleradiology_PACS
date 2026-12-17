"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Study, StudyStatus } from "@axis/types";
import { Search, Filter, FileText } from "lucide-react";
import { clsx } from "clsx";
import { apiClient } from "@/lib/api-client";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { HospitalStudyTimeline } from "@/components/hospital/HospitalStudyTimeline";
import { formatDateTime } from "@/lib/format";
import { StudyHistoryDialog } from "@/components/hospital/StudyHistoryDialog";
import { StudyImageCount } from "@/components/study/StudyImageCount";
import { StudyTAT } from "@/components/study/StudyTAT";

interface TimelineEvent {
  status: StudyStatus;
  timestamp: string;
  actor: string;
}

function buildTimeline(study: Study): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  const submittedAt = study.receivedAt ?? study.createdAt;
  if (submittedAt) {
    events.push({
      status: "HOSPITAL_SUBMITTED",
      timestamp: submittedAt,
      actor: study.hospital?.name ?? "Hospital",
    });
  }

  if (study.assignedAt) {
    events.push({
      status: "ASSIGNED",
      timestamp: study.assignedAt,
      actor: study.assignedRadiologist?.displayName ?? "Manager",
    });
  }

  if (study.reportingStartedAt) {
    events.push({
      status: "IN_READING",
      timestamp: study.reportingStartedAt,
      actor: study.assignedRadiologist?.displayName ?? "Radiologist",
    });
  }

  if (study.signedOffAt) {
    events.push({
      status: "RADIOLOGIST_SIGNED",
      timestamp: study.signedOffAt,
      actor: study.assignedRadiologist?.displayName ?? "Radiologist",
    });
  }

  if (study.managerReviewedAt) {
    events.push({
      status: "MANAGER_REVIEW",
      timestamp: study.managerReviewedAt,
      actor: "Manager",
    });
  }

  if (study.managerApprovedAt) {
    events.push({
      status: "MANAGER_APPROVED",
      timestamp: study.managerApprovedAt,
      actor: "Manager",
    });
  }

  if (study.deliveredAt) {
    events.push({
      status: "DELIVERED_TO_HOSPITAL",
      timestamp: study.deliveredAt,
      actor: "System",
    });
  }

  if (study.hospitalReviewedAt) {
    events.push({
      status: "HOSPITAL_REVIEW",
      timestamp: study.hospitalReviewedAt,
      actor: study.hospital?.name ?? "Hospital",
    });
  }

  if (study.hospitalAcceptedAt) {
    events.push({
      status: "HOSPITAL_ACCEPTED",
      timestamp: study.hospitalAcceptedAt,
      actor: study.hospital?.name ?? "Hospital",
    });
  }

  if (study.completedAt) {
    events.push({
      status: "COMPLETED",
      timestamp: study.completedAt,
      actor: "System",
    });
  }

  if (study.status === "CORRECTION_REQUESTED") {
    events.push({
      status: "CORRECTION_REQUESTED",
      timestamp: study.updatedAt,
      actor: "Manager",
    });
  }

  if (study.status === "HOSPITAL_CHANGE_REQUESTED") {
    events.push({
      status: "HOSPITAL_CHANGE_REQUESTED",
      timestamp: study.updatedAt,
      actor: study.hospital?.name ?? "Hospital",
    });
  }

  if (events.length === 0) {
    events.push({
      status: "HOSPITAL_SUBMITTED",
      timestamp: study.createdAt,
      actor: study.hospital?.name ?? "Hospital",
    });
  }

  return events;
}

const ALL_STATUSES: StudyStatus[] = [
  "HOSPITAL_SUBMITTED",
  "RECEIVING",
  "VALIDATING",
  "UNASSIGNED",
  "ASSIGNED",
  "IN_READING",
  "REPORT_DRAFT",
  "RADIOLOGIST_SIGNED",
  "MANAGER_REVIEW",
  "MANAGER_APPROVED",
  "DELIVERED_TO_HOSPITAL",
  "HOSPITAL_REVIEW",
  "HOSPITAL_ACCEPTED",
  "COMPLETED",
  "CORRECTION_REQUESTED",
  "HOSPITAL_CHANGE_REQUESTED",
];

export default function HospitalTrackerPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StudyStatus | "ALL">("ALL");
  const [studies, setStudies] = useState<Study[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [historyStudyUid, setHistoryStudyUid] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const res = await apiClient.get<{
        data: Study[];
        meta?: { total: number };
      }>("/studies");
      setStudies(res.data ?? []);
    } catch (e) {
      console.error("Failed to load studies", e);
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeStudy = useMemo(() => {
    const active = [...studies]
      .filter((s) => s.status !== "CANCELLED")
      .sort(
        (a, b) =>
          new Date(b.receivedAt ?? b.createdAt).getTime() -
          new Date(a.receivedAt ?? a.createdAt).getTime(),
      );
    return active[0] ?? null;
  }, [studies]);

  const timeline = useMemo(
    () => (activeStudy ? buildTimeline(activeStudy) : []),
    [activeStudy],
  );

  const filtered = useMemo(() => {
    if (!studies.length) return [];
    const matching = [...studies].filter((s) => s.status !== "CANCELLED");
    const list = matching.filter((s) => {
      const matchesSearch =
        search === "" ||
        s.patient?.displayName?.toLowerCase().includes(search.toLowerCase()) ||
        s.accessionNumber?.toLowerCase().includes(search.toLowerCase()) ||
        s.studyDescription?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
    return list;
  }, [studies, search, statusFilter]);

  if (hasError) {
    return (
      <ErrorState
        title="Failed to load studies"
        description="Unable to fetch studies. Please check your connection and try again."
        onRetry={() => load()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-text-primary">
          Study Tracker
        </h1>
        <p className="text-sm text-text-muted">
          Track the status of studies sent to reading
        </p>
      </div>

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
        <div className="flex items-center gap-1.5">
          <Filter size={14} className="text-text-muted" />
          <div className="flex gap-1">
            <button
              onClick={() => setStatusFilter("ALL")}
              className={clsx(
                "rounded px-2 py-1 text-xs font-medium",
                statusFilter === "ALL"
                  ? "bg-accent/10 text-accent"
                  : "text-text-muted hover:text-text-primary",
              )}
            >
              All
            </button>
            {ALL_STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={clsx(
                  "rounded px-2 py-1 text-xs font-medium",
                  statusFilter === s
                    ? "bg-accent/10 text-accent"
                    : "text-text-muted hover:text-text-primary",
                )}
              >
                {s.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <SkeletonTable rows={8} />
      ) : !activeStudy ? (
        <EmptyState
          title="No active studies"
          description="Studies sent to reading will appear here once submitted."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
            <div className="rounded-md border border-border bg-surface p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                Most Recent Study
              </h2>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-text-primary">
                  {activeStudy.patient?.displayName ?? "—"}
                </span>
                <span className="text-xs text-text-muted">
                  Gender: {activeStudy.patient?.gender ?? "—"}
                </span>
                <span className="text-xs text-text-muted">
                  <StudyTAT minutes={activeStudy.tatMinutes} label />
                </span>
                <span className="font-mono text-xs text-text-muted">
                  {activeStudy.accessionNumber}
                </span>
                <span className="text-sm text-text-muted">
                  {activeStudy.studyDescription}
                </span>
                <span className="mt-1 text-sm text-text-muted">
                  {activeStudy.modality} · {activeStudy.bodyPart}
                </span>
                <span className="text-sm text-text-muted">
                  Series / Images:{" "}
                  <StudyImageCount
                    seriesCount={activeStudy.seriesCount}
                    instanceCount={activeStudy.instanceCount}
                    showSeries
                  />
                </span>
                <div className="mt-2 flex items-center gap-2">
                  <StatusBadge status={activeStudy.status} />
                </div>
              </div>
            </div>

            <div className="rounded-md border border-border bg-surface p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                Study Timeline
              </h2>
              <HospitalStudyTimeline
                events={timeline}
                currentStatus={activeStudy.status}
              />
            </div>
          </div>

          <div className="rounded-md border border-border">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-text-muted">
                    <th className="px-4 py-2.5 font-medium">Patient</th>
                    <th className="px-4 py-2.5 font-medium">Study</th>
                    <th className="px-4 py-2.5 font-medium">Modality</th>
                    <th className="px-4 py-2.5 font-medium">Images</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Received</th>
                    <th className="px-4 py-2.5 font-medium">Last Updated</th>
                    <th className="px-4 py-2.5 font-medium">History</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr
                      key={s.studyInstanceUid}
                      className="border-b border-border last:border-b-0 hover:bg-surface-raised/50"
                    >
                      <td className="px-4 py-2.5 font-medium text-text-primary">
                        <div>{s.patient?.displayName ?? "—"}</div>
                        <div className="text-xs font-normal text-text-muted">
                          Gender: {s.patient?.gender ?? "—"}
                        </div>
                        <div className="text-xs font-normal text-text-muted">
                          <StudyTAT minutes={s.tatMinutes} label />
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-text-muted">
                        {s.studyDescription}
                      </td>
                      <td className="px-4 py-2.5 text-text-muted">
                        {s.modality}
                      </td>
                      <td className="px-4 py-2.5 text-text-muted">
                        <StudyImageCount
                          seriesCount={s.seriesCount}
                          instanceCount={s.instanceCount}
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-2.5 text-text-muted">
                        {s.receivedAt
                          ? formatDateTime(s.receivedAt)
                          : s.createdAt
                            ? formatDateTime(s.createdAt)
                            : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-text-muted">
                        {formatDateTime(s.updatedAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setHistoryStudyUid(s.studyInstanceUid)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                          aria-label={`View history for ${s.patient?.displayName ?? "study"}`}
                        >
                          <FileText size={13} />
                          History
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-8 text-center text-text-muted"
                      >
                        No studies match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {historyStudyUid && (
        <StudyHistoryDialog
          studyUid={historyStudyUid}
          onClose={() => setHistoryStudyUid(null)}
        />
      )}
    </div>
  );
}
