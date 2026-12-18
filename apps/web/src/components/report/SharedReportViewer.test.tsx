import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { SharedReportViewer } from "./SharedReportViewer";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("SharedReportViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/share/report#secret-token");
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        expiresAt: "2025-01-03T00:00:00.000Z",
        study: {
          studyDate: "2025-01-01T00:00:00.000Z",
          modality: "CT",
          bodyPart: "CHEST",
          studyDescription: "Chest CT",
          hospitalName: "Test Hospital",
        },
        report: {
          version: 1,
          signedOffAt: "2025-01-02T00:00:00.000Z",
          authorName: "Test Radiologist",
          clinicalHistory: "Cough",
          technique: "CT chest",
          comparison: "None",
          findings: "No acute findings",
          impression: "Normal",
          recommendations: "",
          criticalFinding: false,
          reportBody: "Final report text",
        },
      },
    });
  });

  it("sends the fragment token in a header and removes it from browser history", async () => {
    render(<SharedReportViewer />);

    await screen.findByText("Final report text");
    expect(apiClient.get).toHaveBeenCalledWith("/reports/shared", {
      headers: { "x-report-share-token": "secret-token" },
      cache: "no-store",
    });
    expect(window.location.hash).toBe("");
    expect(screen.getByText("Read-only shared report")).toBeTruthy();
  });

  it("shows a generic unavailable state for a rejected link", async () => {
    window.history.replaceState({}, "", "/share/report#invalid-token");
    vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("not found"));

    render(<SharedReportViewer />);

    expect(
      await screen.findByText(
        "This link is invalid, expired, revoked, or no longer refers to the current finalized report.",
      ),
    ).toBeTruthy();
    expect(apiClient.get).toHaveBeenCalledWith(
      "/reports/shared",
      expect.objectContaining({
        headers: { "x-report-share-token": "invalid-token" },
      }),
    );
  });
});
