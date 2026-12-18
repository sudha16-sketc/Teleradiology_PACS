import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatTatMinutes, StudyTAT } from "./StudyTAT";

describe("StudyTAT", () => {
  it("formats server-derived minutes and leaves missing values unavailable", () => {
    expect(formatTatMinutes(0)).toBe("0m");
    expect(formatTatMinutes(90)).toBe("1h 30m");
    expect(formatTatMinutes(null)).toBe("—");
    expect(formatTatMinutes(-1)).toBe("—");

    render(<StudyTAT minutes={90} label />);
    expect(screen.getByText("Total TAT: 1h 30m")).toBeTruthy();
  });
});
