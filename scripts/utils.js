export function escapeHTML(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

export function getPointCoordinates(point) {
  const coordinates = Array.isArray(point.coordinates)
    ? point.coordinates
    : [point.latitude, point.longitude];

  if (coordinates.some((value) => value == null || value === "")) return null;

  const [lat, lng] = coordinates.map(Number);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  return [lat, lng];
}

const MONTH_INDEX = {
  janvier: 0,
  janv: 0,
  février: 1,
  fevrier: 1,
  févr: 1,
  fevr: 1,
  mars: 2,
  avril: 3,
  avr: 3,
  mai: 4,
  juin: 5,
  juillet: 6,
  juil: 6,
  août: 7,
  aout: 7,
  septembre: 8,
  sept: 8,
  octobre: 9,
  oct: 9,
  novembre: 10,
  nov: 10,
  décembre: 11,
  decembre: 11,
  déc: 11,
  dec: 11,
};

const MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const MONTH_STARTS = MONTH_LENGTHS.map((_, index) =>
  MONTH_LENGTHS.slice(0, index).reduce((sum, days) => sum + days, 0),
);

export function getGuardedMonths(periods = []) {
  const guarded = new Set();

  for (const period of periods) {
    const matches = [
      ...String(period)
        .toLocaleLowerCase("fr")
        .matchAll(/(\d{1,2})\s+([a-zéûôîàèùç]+)/gi),
    ];

    if (matches.length < 2) continue;

    const startDay = Number(matches[0][1]);
    const startMonth = MONTH_INDEX[matches[0][2]];
    const endDay = Number(matches[1][1]);
    const endMonth = MONTH_INDEX[matches[1][2]];

    if (startMonth === undefined || endMonth === undefined) continue;

    if (
      startDay < 1 ||
      startDay > MONTH_LENGTHS[startMonth] ||
      endDay < 1 ||
      endDay > MONTH_LENGTHS[endMonth]
    ) {
      continue;
    }

    const start = MONTH_STARTS[startMonth] + startDay - 1;
    const end = MONTH_STARTS[endMonth] + endDay - 1;

    MONTH_LENGTHS.forEach((length, month) => {
      const monthStart = MONTH_STARTS[month];
      const monthEnd = monthStart + length - 1;

      const overlaps =
        start <= end
          ? monthStart <= end && monthEnd >= start
          : monthEnd >= start || monthStart <= end;

      if (overlaps) guarded.add(month);
    });
  }

  return guarded;
}
