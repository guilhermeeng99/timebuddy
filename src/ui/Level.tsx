import { type HourBand, hourBand } from '../time/band';
import { zones } from '../time/zone-table';
import { usePreferences, useShownHour } from './services';

/** A small bar for a kind of hour. It says nothing to a screen reader: the words beside it do. */
export const Level = ({ band }: { band: HourBand }) => (
  <span aria-hidden className="level" data-band={band} />
);

/** How good the moment on the screen is in this zone. */
export function ZoneLevel({ zoneId }: { zoneId: string }) {
  // Any height would be a guess at the hour (rule 5).
  if (!zones.has(zoneId)) {
    return (
      <span aria-hidden className="level-lost">
        ?
      </span>
    );
  }
  return <KnownLevel zoneId={zoneId} />;
}

function KnownLevel({ zoneId }: { zoneId: string }) {
  const { workingHours } = usePreferences();
  return <Level band={hourBand(useShownHour(zoneId), workingHours)} />;
}
