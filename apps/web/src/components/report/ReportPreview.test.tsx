import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Study } from "@axis/types";
import { ReportPreview } from "./ReportPreview";

describe("ReportPreview", () => {
  it("includes the patient's gender in the report details", () => {
    const study: Study = {
      studyInstanceUid: "1.2.3",
      patient: {
        patientId: "P-123",
        displayName: "Test Patient",
        gender: "F",
        hospitalId: "hospital-1",
      },
      accessionNumber: "ACC-123",
      studyDate: "2025-01-01",
      studyTime: "12:00:00",
      modality: "CT",
      bodyPart: "CHEST",
      hospital: {
        id: "hospital-1",
        name: "Test Hospital",
        code: "TEST",
        timezone: "UTC",
        isActive: true,
        createdAt: "2025-01-01",
      },
      hospitalId: "hospital-1",
      referringPhysician: "",
      studyDescription: "Chest CT",
      priority: "ROUTINE",
      status: "RADIOLOGIST_SIGNED",
      subspecialty: "GENERAL",
      seriesCount: 1,
      instanceCount: 1,
      createdAt: "2025-01-01",
      updatedAt: "2025-01-01",
    };

    render(
      <ReportPreview
        study={study}
        reportId="report-1"
        reportVersion={1}
        contentHtml="<p>Report text</p>"
      />,
    );

    expect(screen.getByText("Gender")).toBeTruthy();
    expect(screen.getByText("F")).toBeTruthy();
  });
});
