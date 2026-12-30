import table from './zone-table.json';
import { createZones } from './zones';

/** The app's zones, from the table that ships with it. */
export const zones = createZones(table);
