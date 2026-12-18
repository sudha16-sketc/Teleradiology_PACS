"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, Link2, Loader2, RotateCcw, X } from "lucide-react";
import { apiClient, failureOf } from "@/lib/api-client";

interface ShareLink {
  id: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  accessCount: number;
  lastAccessedAt: string | null;
  report: { version: number };
  isCurrentReport: boolean;
}

interface ShareLinksEnvelope {
  data: ShareLink[];
}

interface CreatedShareLink {
  id: string;
  token: string;
  expiresAt: string;
  url: string;
}

type CreatedShareLinkResponse = Omit<CreatedShareLink, "url">;

export function ReportShareLinks({ studyUid }: { studyUid: string }) {
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [expiresInHours, setExpiresInHours] = useState(24);
  const [createdLink, setCreatedLink] = useState<CreatedShareLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const load = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    try {
      const response = await apiClient.get<ShareLinksEnvelope>(
        `/reports/${encodeURIComponent(studyUid)}/share-links`,
      );
      setLinks(response.data ?? []);
      return true;
    } catch (error) {
      setNotice({ kind: "error", text: failureOf(error).message });
      return false;
    } finally {
      setLoading(false);
    }
  }, [studyUid]);

  useEffect(() => {
    void load();
  }, [load]);

  const createLink = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    setCreatedLink(null);
    try {
      const response = await apiClient.post<{ data: CreatedShareLinkResponse }>(
        `/reports/${encodeURIComponent(studyUid)}/share-links`,
        { expiresInHours },
      );
      const link = {
        ...response.data,
        url: `${window.location.origin}/share/report#${response.data.token}`,
      };
      setCreatedLink(link);
      if (await load()) {
        setNotice({
          kind: "success",
          text: "Link created. Copy it now; the secret is shown only once.",
        });
      }
    } catch (error) {
      setNotice({ kind: "error", text: failureOf(error).message });
    } finally {
      setBusy(false);
    }
  };

  const revokeLink = async (id: string) => {
    if (busy || !window.confirm("Revoke this report share link?")) return;
    setBusy(true);
    setNotice(null);
    try {
      await apiClient.delete(
        `/reports/${encodeURIComponent(studyUid)}/share-links/${encodeURIComponent(id)}`,
      );
      setCreatedLink(null);
      if (await load()) {
        setNotice({ kind: "success", text: "Share link revoked." });
      }
    } catch (error) {
      setNotice({ kind: "error", text: failureOf(error).message });
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (!createdLink) return;
    try {
      await navigator.clipboard.writeText(createdLink.url);
      setNotice({ kind: "success", text: "Share link copied to clipboard." });
    } catch {
      setNotice({
        kind: "error",
        text: "Clipboard access failed. Copy the link from the field below.",
      });
    }
  };

  return (
    <section className="rounded-md border border-border bg-surface p-4">
      <div className="flex items-center gap-2">
        <Link2 size={15} className="text-accent" />
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Share final report
        </h2>
      </div>
      <p className="mt-2 text-xs leading-5 text-text-muted">
        Anyone with the link can read this finalized report until it expires.
        The link cannot access DICOM images or other study records.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`share-expiry-${studyUid}`}>
          Link expiry
        </label>
        <select
          id={`share-expiry-${studyUid}`}
          value={expiresInHours}
          onChange={(event) => setExpiresInHours(Number(event.target.value))}
          className="rounded-md border border-border bg-surface px-2 py-1.5 text-xs text-text-primary"
        >
          <option value={1}>1 hour</option>
          <option value={24}>24 hours</option>
          <option value={72}>3 days</option>
          <option value={168}>7 days</option>
        </select>
        <button
          type="button"
          disabled={busy}
          onClick={() => void createLink()}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-background hover:bg-accent/90 disabled:opacity-50"
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Link2 size={13} />}
          Create link
        </button>
      </div>

      {createdLink && (
        <div className="mt-3 rounded-md border border-border bg-surface-raised p-3">
          <label
            htmlFor={`share-url-${studyUid}`}
            className="text-xs font-medium text-text-muted"
          >
            Copy link · expires {new Date(createdLink.expiresAt).toLocaleString()}
          </label>
          <div className="mt-1 flex gap-2">
            <input
              id={`share-url-${studyUid}`}
              readOnly
              value={createdLink.url}
              className="min-w-0 flex-1 rounded border border-border bg-surface px-2 py-1.5 font-mono text-xs text-text-primary"
            />
            <button
              type="button"
              onClick={() => void copyLink()}
              aria-label="Copy share link"
              className="rounded border border-border p-2 text-text-muted hover:text-text-primary"
            >
              <Copy size={14} />
            </button>
          </div>
        </div>
      )}

      {notice && (
        <p
          role="status"
          className={`mt-3 text-xs ${
            notice.kind === "error" ? "text-error" : "text-success"
          }`}
        >
          {notice.text}
        </p>
      )}

      <div className="mt-4 border-t border-border pt-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-text-primary">
            Existing links
          </h3>
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              void load();
            }}
            aria-label="Refresh share links"
            className="rounded p-1 text-text-muted hover:text-text-primary"
          >
            <RotateCcw size={13} />
          </button>
        </div>
        {loading ? (
          <p className="mt-2 text-xs text-text-muted">Loading links…</p>
        ) : links.length === 0 ? (
          <p className="mt-2 text-xs text-text-muted">No share links created.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {links.map((link) => {
              const isUnexpired =
                !link.revokedAt && new Date(link.expiresAt).getTime() > Date.now();
              const isActive = isUnexpired && link.isCurrentReport;
              return (
                <li
                  key={link.id}
                  className="flex items-center justify-between gap-3 rounded border border-border px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-text-primary">
                      Version {link.report.version} ·{" "}
                      {isActive
                        ? `Expires ${new Date(link.expiresAt).toLocaleString()}`
                        : link.revokedAt
                          ? "Revoked"
                          : !isUnexpired
                            ? "Expired"
                            : "Superseded"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      {link.accessCount} views
                      {link.lastAccessedAt
                        ? ` · Last viewed ${new Date(link.lastAccessedAt).toLocaleString()}`
                        : ""}
                    </p>
                  </div>
                  {isUnexpired && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void revokeLink(link.id)}
                      aria-label={`Revoke version ${link.report.version} share link`}
                      className="rounded border border-border p-1.5 text-text-muted hover:text-error disabled:opacity-50"
                    >
                      <X size={14} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
