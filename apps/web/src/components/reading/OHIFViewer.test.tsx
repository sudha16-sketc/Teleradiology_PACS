import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OHIFViewer } from "./OHIFViewer";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@/lib/platform", () => ({
  isDesktop: () => false,
  ohifViewerUrl: (studyUid: string) =>
    `/ohif/viewer?StudyInstanceUIDs=${encodeURIComponent(studyUid)}`,
}));

vi.mock("@/lib/desktop-bridge", () => ({
  openViewerWindow: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: { get },
  failureOf: vi.fn(),
}));

vi.mock("@/lib/imaging-availability", () => ({
  IMAGING_AVAILABILITY_TITLES: {},
  isAvailabilityRetryable: () => false,
  shouldShowRecoveryPanel: () => false,
}));

vi.mock("@/components/ErrorPanel", () => ({
  ErrorPanel: () => null,
}));

vi.mock("@/components/reading/DicomRecoveryPanel", () => ({
  DicomRecoveryPanel: () => null,
}));

describe("OHIFViewer", () => {
  beforeEach(() => {
    get.mockReset();
    get.mockResolvedValue({
      data: {
        state: "AVAILABLE",
        reason: "",
        expectedSeriesCount: 1,
        actualSeriesCount: 1,
        expectedInstanceCount: 1,
        actualInstanceCount: 1,
      },
    });
  });

  it("offers a same-origin separate-tab link for an available study", async () => {
    render(<OHIFViewer studyInstanceUid="1.2.3&other=uid" />);

    const link = await screen.findByRole("link", {
      name: "Open viewer in a new tab",
    });
    expect(link).toHaveAttribute(
      "href",
      "/ohif/viewer?StudyInstanceUIDs=1.2.3%26other%3Duid",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
