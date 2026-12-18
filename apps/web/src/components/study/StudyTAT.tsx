interface StudyTATProps {
  minutes?: number | null;
  label?: boolean;
}

export function formatTatMinutes(minutes?: number | null): string {
  if (
    minutes === undefined ||
    minutes === null ||
    !Number.isFinite(minutes) ||
    minutes < 0
  ) {
    return "—";
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0 ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

export function StudyTAT({ minutes, label = false }: StudyTATProps) {
  const value = formatTatMinutes(minutes);
  return (
    <span title="Total turnaround time">
      {label ? "Total TAT: " : ""}
      {value}
    </span>
  );
}
