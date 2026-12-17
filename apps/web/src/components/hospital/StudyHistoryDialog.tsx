"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { apiClient, failureOf } from "@/lib/api-client";
import { apiUrl } from "@/lib/platform";

interface HistoryAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

interface StudyHistory {
  patientName: string;
  patientAge: number | null;
  gender: string | null;
  referringPhysician: string;
  clinicalHistory: string;
  canEditClinicalHistory: boolean;
  attachment: HistoryAttachment | null;
}

interface HistoryEnvelope {
  data: StudyHistory;
}

interface HistoryMutationEnvelope {
  data: { clinicalHistory: string };
}

interface StudyHistoryDialogProps {
  studyUid: string;
  onClose: () => void;
}

export function StudyHistoryDialog({
  studyUid,
  onClose,
}: StudyHistoryDialogProps) {
  const [history, setHistory] = useState<StudyHistory | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [draftHistory, setDraftHistory] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [mutationMessage, setMutationMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setHistory(null);
    try {
      const response = await apiClient.get<HistoryEnvelope>(
        `/studies/${encodeURIComponent(studyUid)}/history`,
      );
      setHistory(response.data);
      setDraftHistory(response.data.clinicalHistory);
    } catch (error: unknown) {
      setErrorMessage(failureOf(error).message);
    } finally {
      setIsLoading(false);
    }
  }, [studyUid]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveHistory = async () => {
    if (!history || isMutating) return;
    const clinicalHistory = draftHistory.trim();
    if (!clinicalHistory) {
      setMutationError("Clinical history cannot be blank. Use Delete to remove it.");
      return;
    }
    if (clinicalHistory.length > 10000) {
      setMutationError("Clinical history must be 10,000 characters or fewer.");
      return;
    }

    setIsMutating(true);
    setMutationError(null);
    setMutationMessage(null);
    try {
      const response = await apiClient.patch<HistoryMutationEnvelope>(
        `/studies/${encodeURIComponent(studyUid)}/history`,
        { clinicalHistory },
      );
      setHistory({ ...history, clinicalHistory: response.data.clinicalHistory });
      setDraftHistory(response.data.clinicalHistory);
      setIsEditing(false);
      setMutationMessage("Clinical history updated.");
    } catch (error: unknown) {
      setMutationError(failureOf(error).message);
    } finally {
      setIsMutating(false);
    }
  };

  const deleteHistory = async () => {
    if (!history || isMutating) return;
    if (
      !window.confirm(
        "Delete this clinical history? This action cannot be undone.",
      )
    ) {
      return;
    }

    setIsMutating(true);
    setMutationError(null);
    setMutationMessage(null);
    try {
      const response = await apiClient.delete<HistoryMutationEnvelope>(
        `/studies/${encodeURIComponent(studyUid)}/history`,
      );
      setHistory({ ...history, clinicalHistory: response.data.clinicalHistory });
      setDraftHistory("");
      setIsEditing(false);
      setMutationMessage("Clinical history deleted.");
    } catch (error: unknown) {
      setMutationError(failureOf(error).message);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-history-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-surface shadow-xl"
      >
        <header className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <h2 id="study-history-title" className="text-lg font-semibold">
              Patient History
            </h2>
            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
              {studyUid}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 hover:bg-muted"
            aria-label="Close patient history"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading history…
          </div>
        ) : errorMessage ? (
          <div className="p-6" role="alert">
            <p className="text-sm text-destructive">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              Try again
            </button>
          </div>
        ) : history ? (
          <div className="space-y-5 p-6">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Patient Name</dt>
                <dd className="mt-1 font-medium">{history.patientName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Patient Age</dt>
                <dd className="mt-1 font-medium">
                  {history.patientAge ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Gender</dt>
                <dd className="mt-1 font-medium">{history.gender ?? "—"}</dd>
              </div>
            </dl>

            <div>
              <h3 className="text-xs font-medium text-muted-foreground">
                Referring Doctor
              </h3>
              <p className="mt-1 whitespace-pre-wrap">
                {history.referringPhysician || "—"}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-medium text-muted-foreground">
                  Clinical History
                </h3>
                {history.canEditClinicalHistory && !isEditing && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftHistory(history.clinicalHistory);
                        setMutationError(null);
                        setMutationMessage(null);
                        setIsEditing(true);
                      }}
                      className="rounded border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
                    >
                      Edit history
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteHistory()}
                      disabled={isMutating || !history.clinicalHistory.trim()}
                      className="rounded border border-destructive/40 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
                    >
                      Delete history
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div className="mt-2 space-y-2">
                  <textarea
                    aria-label="Clinical History"
                    rows={6}
                    maxLength={10000}
                    value={draftHistory}
                    onChange={(event) => setDraftHistory(event.target.value)}
                    className="w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {draftHistory.length}/10,000 characters
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void saveHistory()}
                      disabled={isMutating}
                      className="rounded bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                    >
                      {isMutating ? "Saving…" : "Save history"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftHistory(history.clinicalHistory);
                        setIsEditing(false);
                        setMutationError(null);
                      }}
                      disabled={isMutating}
                      className="rounded border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 whitespace-pre-wrap break-words">
                  {history.clinicalHistory || "—"}
                </p>
              )}
              {mutationError && (
                <p className="mt-2 text-sm text-destructive" role="alert">
                  {mutationError}
                </p>
              )}
              {mutationMessage && (
                <p className="mt-2 text-sm text-success" role="status">
                  {mutationMessage}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-medium text-muted-foreground">
                Supporting File
              </h3>
              {history.attachment ? (
                <a
                  href={apiUrl(
                    `/studies/history-attachments/${encodeURIComponent(history.attachment.id)}`,
                  )}
                  download={history.attachment.originalName}
                  className="mt-1 inline-flex items-center gap-2 break-all text-sm text-accent hover:underline"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  {history.attachment.originalName}
                </a>
              ) : (
                <p className="mt-1 text-sm">No supporting file attached.</p>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
