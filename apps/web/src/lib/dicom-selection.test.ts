import { describe, expect, it } from "vitest";

import {
  classifySelection,
  MAX_FILE_BYTES,
  MAX_FILES,
  validateSelection,
} from "./dicom-selection";

describe("DICOM selection budgets", () => {
  it("classifies image-only, DICOM/ZIP, mixed, and empty selections", () => {
    expect(classifySelection([])).toBe("empty");
    expect(classifySelection([{ name: "study.zip" }])).toBe("dicom");
    expect(classifySelection([{ name: "scan.JPEG" }, { name: "image.png" }])).toBe(
      "images",
    );
    expect(
      classifySelection([{ name: "scan.png" }, { name: "study.dcm" }]),
    ).toBe("mixed");
  });

  it("keeps distinct same-named desktop files and removes repeated paths", () => {
    const result = validateSelection([
      { name: "IM0001.dcm", size: 10, path: "C:\\study-a\\IM0001.dcm" },
      { name: "IM0001.dcm", size: 10, path: "C:\\study-b\\IM0001.dcm" },
      { name: "IM0001.dcm", size: 10, path: "C:\\study-a\\IM0001.dcm" },
    ]);

    expect(result).toMatchObject({ ok: true, skipped: 1 });
    if (result.ok) expect(result.files).toHaveLength(2);
  });

  it("rejects disallowed types, oversized files, oversized totals, and excessive counts", () => {
    expect(validateSelection([{ name: "report.pdf", size: 1 }])).toMatchObject({
      ok: false,
      code: "empty",
    });
    expect(
      validateSelection([{ name: "large.dcm", size: MAX_FILE_BYTES + 1 }]),
    ).toMatchObject({ ok: false, code: "file_too_large" });
    expect(
      validateSelection([
        { name: "a.dcm", size: MAX_FILE_BYTES },
        { name: "b.dcm", size: MAX_FILE_BYTES },
        { name: "c.dcm", size: MAX_FILE_BYTES },
        { name: "d.dcm", size: MAX_FILE_BYTES },
        { name: "e.dcm", size: 1 },
      ]),
    ).toMatchObject({ ok: false, code: "total_too_large" });
    expect(
      validateSelection(
        Array.from({ length: MAX_FILES + 1 }, (_, index) => ({
          name: `${index}.dcm`,
          size: 1,
        })),
      ),
    ).toMatchObject({ ok: false, code: "too_many" });
  });
});