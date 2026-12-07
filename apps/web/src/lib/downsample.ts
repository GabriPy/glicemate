import type { Reading } from '@/api/glucose';

/**
 * Riduce le letture da disegnare mantenendo primi/ultimi punti e, per ogni
 * fascia, il minimo e il massimo: i picchi clinici non vengono persi.
 */
export function downsampleReadings(readings: Reading[], maxPoints = 600): Reading[] {
  if (readings.length <= maxPoints || maxPoints < 4) return readings;

  const sorted = [...readings].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  );

  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const interior = sorted.slice(1, -1);
  const buckets = Math.floor((maxPoints - 2) / 2);
  const result: Reading[] = [first];

  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = Math.floor((bucket * interior.length) / buckets);
    const end = Math.max(
      start + 1,
      Math.floor(((bucket + 1) * interior.length) / buckets),
    );
    const chunk = interior.slice(start, end);
    if (!chunk.length) continue;

    let min = chunk[0]!;
    let max = chunk[0]!;
    for (const reading of chunk) {
      if (reading.valueMgdl < min.valueMgdl) min = reading;
      if (reading.valueMgdl > max.valueMgdl) max = reading;
    }

    const picked =
      min.id === max.id
        ? [min]
        : [
            new Date(min.measuredAt).getTime() <= new Date(max.measuredAt).getTime()
              ? min
              : max,
            new Date(min.measuredAt).getTime() <= new Date(max.measuredAt).getTime()
              ? max
              : min,
          ];
    result.push(...picked);
  }

  result.push(last);
  return result;
}
