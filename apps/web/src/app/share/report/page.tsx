import type { Metadata } from "next";
import { SharedReportViewer } from "@/components/report/SharedReportViewer";

export const metadata: Metadata = {
  title: "Shared radiology report",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function SharedReportPage() {
  return <SharedReportViewer />;
}
