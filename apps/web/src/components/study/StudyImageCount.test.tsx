import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudyImageCount } from "./StudyImageCount";

describe("StudyImageCount", () => {
  it("shows image count in lists and both persisted counts in study details", () => {
    const { rerender } = render(
      <StudyImageCount seriesCount={3} instanceCount={12} />,
    );
    expect(screen.getByText("12").getAttribute("title")).toBe(
      "3 series / 12 images",
    );

    rerender(
      <StudyImageCount
        seriesCount={3}
        instanceCount={12}
        showSeries
      />,
    );
    expect(screen.getByText("3 / 12").getAttribute("title")).toBe(
      "3 series / 12 images",
    );
  });
});
