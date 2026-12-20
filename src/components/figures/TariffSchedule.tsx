export default function TariffSchedule({ variant = 'full' }: { variant?: 'compact' | 'full' }) {
  return <figure data-figure="schedule" data-variant={variant} />;
}
