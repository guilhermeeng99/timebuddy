import { type SavedCity, saveCity, savedName } from '../board/board';
import { cityByCode } from '../cities/catalog';
import { text } from '../text/app';
import { formatClock } from '../time/format';
import { zones } from '../time/zone-table';
import { ZoneLevel } from './Level';
import { useBoard, useInstant, usePreferences, useView } from './services';
import { useAddCity } from './use-add-city';

const SUGGESTED = [
  'sao-paulo',
  'new-york',
  'lisbon',
  'london',
  'dubai',
  'mumbai',
  'tokyo',
  'sydney',
];

/** Until there is a second city there is nothing to compare, so this offers some. */
export function FirstCities() {
  const board = useBoard();
  const isPreview = useView((view) => view.preview !== null);
  // These buttons add to the person's own board, which a preview hides.
  if (board.cities.length || isPreview) return null;
  const offered = SUGGESTED.map(cityByCode)
    .filter((city) => city !== null)
    .filter(({ code }) => code !== board.home.key);
  return (
    <section>
      <h2 className="mt-6 mb-4 text-balance px-[18px] font-display text-2xl leading-tight">
        {text.board.empty}
      </h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {offered.map(saveCity).map((city, i) => (
          <FirstCity key={city.key} city={city} place={i} />
        ))}
      </div>
    </section>
  );
}

function FirstCity({ city, place }: { city: SavedCity; place: number }) {
  const addCity = useAddCity();
  const instant = useInstant();
  const { clock } = usePreferences();
  return (
    <button
      type="button"
      className="first-city press-soft rise"
      style={{ animationDelay: `${place * 45}ms` }}
      onClick={() => addCity(city, true)}
    >
      <ZoneLevel zoneId={city.zoneId} />
      <span>
        <span className="block font-display text-[15px] leading-tight max-[359px]:text-[14px]">
          {savedName(city)}
        </span>
        {/* The name is enough to press it by. */}
        <span aria-hidden className="first-city-clock even-figures">
          {formatClock(zones.localAt(city.zoneId, instant), clock)}
        </span>
      </span>
    </button>
  );
}
