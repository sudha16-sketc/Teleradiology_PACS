import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { apiClient } from "@/lib/api-client";
import { StudyHistoryDialog } from "./StudyHistoryDialog";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  failureOf: (error: unknown) =>
    error instanceof Error ? { message: error.message } : { message: "Failed" },
}));

describe("StudyHistoryDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the selected study history and exposes its private attachment link", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        studyInstanceUid: "1.2.3",
        patientName: "History Test",
        patientAge: 54,
        gender: "F",
        referringPhysician: "Dr. Example",
        clinicalHistory: "Symptoms and relevant history.",
        canEditClinicalHistory: true,
        attachment: {
          id: "attachment-1",
          originalName: "supporting-notes.pdf",
          mimeType: "application/pdf",
          sizeBytes: 120,
        },
      },
    });

    render(
      <StudyHistoryDialog studyUid="1.2.3" onClose={() => undefined} />,
    );

    expect(await screen.findByText("History Test")).toBeTruthy();
    expect(screen.getByText("54")).toBeTruthy();
    expect(screen.getByText("F")).toBeTruthy();
    expect(screen.getByText("Symptoms and relevant history.")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /supporting-notes\.pdf/i }).getAttribute("href"),
    ).toContain("/api/studies/history-attachments/attachment-1");
    expect(apiClient.get).toHaveBeenCalledWith("/studies/1.2.3/history");
  });

  it("saves an edited clinical history", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        patientName: "History Test",
        patientAge: 54,
        gender: "F",
        referringPhysician: "Dr. Example",
        clinicalHistory: "Original history",
        canEditClinicalHistory: true,
        attachment: null,
      },
    });
    vi.mocked(apiClient.patch).mockResolvedValue({
      data: { clinicalHistory: "Corrected history" },
    });

    render(
      <StudyHistoryDialog studyUid="1.2.3" onClose={() => undefined} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Edit history" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Clinical History" }), {
      target: { value: "  Corrected history  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save history" }));

    expect(await screen.findByText("Clinical history updated.")).toBeTruthy();
    expect(apiClient.patch).toHaveBeenCalledWith("/studies/1.2.3/history", {
      clinicalHistory: "Corrected history",
    });
    expect(screen.getByText("Corrected history")).toBeTruthy();
  });

  it("requires confirmation before deleting clinical history", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        patientName: "History Test",
        patientAge: 54,
        gender: "F",
        referringPhysician: "",
        clinicalHistory: "History to delete",
        canEditClinicalHistory: true,
        attachment: null,
      },
    });
    vi.mocked(apiClient.delete).mockResolvedValue({
      data: { clinicalHistory: "" },
    });
    const confirm = vi.spyOn(window, "confirm");
    confirm.mockReturnValueOnce(false).mockReturnValueOnce(true);

    render(
      <StudyHistoryDialog studyUid="1.2.3" onClose={() => undefined} />,
    );
    const deleteButton = await screen.findByRole("button", {
      name: "Delete history",
    });
    fireEvent.click(deleteButton);
    expect(apiClient.delete).not.toHaveBeenCalled();

    fireEvent.click(deleteButton);
    expect(await screen.findByText("Clinical history deleted.")).toBeTruthy();
    expect(apiClient.delete).toHaveBeenCalledWith("/studies/1.2.3/history");
    expect(confirm).toHaveBeenCalledWith(
      "Delete this clinical history? This action cannot be undone.",
    );
    confirm.mockRestore();
  });
});
