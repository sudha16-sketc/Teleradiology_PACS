interface StudyImageCountProps {
  seriesCount: number;
  instanceCount: number;
  showSeries?: boolean;
}

export function StudyImageCount({
  seriesCount,
  instanceCount,
  showSeries = false,
}: StudyImageCountProps) {
  return (
    <span title={`${seriesCount} series / ${instanceCount} images`}>
      {showSeries
        ? `${seriesCount.toLocaleString()} / ${instanceCount.toLocaleString()}`
        : instanceCount.toLocaleString()}
    </span>
  );
}
