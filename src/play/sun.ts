const DEGREE = Math.PI / 180;
const FULL_TURN = 2 * Math.PI;
const MS_PER_DAY = 86_400_000;
/** Noon UTC on 1 January 2000, from which the formulas below count days. */
const J2000 = Date.UTC(2000, 0, 1, 12);

// The village centre. The game is so small that the sun is the same everywhere in it.
const LATITUDE = 39.2958 * DEGREE;
const LONGITUDE = -8.6583 * DEGREE;

export interface SunPosition {
  /** Radians above the horizon. Negative at night. */
  readonly height: number;
  /** Radians clockwise from north, from 0 up to 2 PI, as in the world contract. */
  readonly heading: number;
}

/**
 * Where the sun is, seen from the village. A Date is a moment in UTC, so the time zone of the
 * device does not matter. Ignores the bending of light by the air, about half a degree at sunset.
 *
 * Low-precision formulas of the Astronomical Almanac (US Naval Observatory).
 */
export function sunPosition(date: Date): SunPosition {
  const days = (date.getTime() - J2000) / MS_PER_DAY;

  // Where the sun is along its yearly path. The sine terms correct for the oval orbit.
  const anomaly = (357.529 + 0.98560028 * days) * DEGREE;
  const meanLongitude = 280.459 + 0.98564736 * days;
  const longitude =
    (meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * DEGREE;

  // The same place measured from the equator. The tilt of the Earth makes the seasons.
  const tilt = (23.439 - 0.00000036 * days) * DEGREE;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(longitude));

  // How far the Earth has turned since the sun was due south of the village.
  const greenwichTurn = (280.46062 + 360.98564737 * days) * DEGREE;
  const hourAngle = greenwichTurn + LONGITUDE - rightAscension;

  // Directions as seen by someone standing in the village.
  const east = -Math.cos(declination) * Math.sin(hourAngle);
  const north =
    Math.sin(declination) * Math.cos(LATITUDE) -
    Math.cos(declination) * Math.cos(hourAngle) * Math.sin(LATITUDE);
  const up =
    Math.sin(declination) * Math.sin(LATITUDE) +
    Math.cos(declination) * Math.cos(hourAngle) * Math.cos(LATITUDE);

  return {
    height: Math.atan2(up, Math.hypot(east, north)),
    heading: (Math.atan2(east, north) + FULL_TURN) % FULL_TURN,
  };
}
