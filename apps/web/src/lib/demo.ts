import type { Reading } from '@/api/glucose';
import type { GlucoseRanges } from '@/api/settings';

/** Fasce standard usate nelle anteprime (non sono le impostazioni dell'utente). */
export const DEMO_RANGES: GlucoseRanges = {
  veryLow: 54,
  low: 70,
  high: 180,
  veryHigh: 250,
};

/**
 * Dati dimostrativi deterministici per le anteprime del prodotto.
 * Sono chiaramente etichettati come esempio e non provengono dal sensore.
 */
export function createDemoReadings(
  hours = 24,
  stepMinutes = 15,
  endMs: number = Date.now(),
): Reading[] {
  const count = Math.max(2, Math.floor((hours * 60) / stepMinutes));
  const end = endMs;
  const meals = [
    { at: 8.5, height: 92, width: 1.15 },
    { at: 13, height: 78, width: 1.25 },
    { at: 19.5, height: 104, width: 1.35 },
  ];

  const values: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const time = new Date(end - (count - 1 - index) * stepMinutes * 60_000);
    const hour = time.getHours() + time.getMinutes() / 60;
    const circadian = 108 + 16 * Math.sin(((hour - 5) / 24) * Math.PI * 2);
    const mealEffect = meals.reduce((sum, meal) => {
      return sum + meal.height * Math.exp(-((hour - meal.at) ** 2) / (2 * meal.width ** 2));
    }, 0);
    const gentleNoise = 5 * Math.sin(index * 1.7) + 3 * Math.cos(index * 0.6);
    const value = Math.round(Math.min(268, Math.max(58, circadian + mealEffect + gentleNoise)));
    values.push(value);
  }

  return values.map((value, index) => {
    const previous = index > 0 ? values[index - 1]! : value;
    const delta = value - previous;
    return {
      id: `demo-${index}`,
      valueMgdl: value,
      trend: delta > 6 ? 'SingleUp' : delta < -6 ? 'SingleDown' : 'Flat',
      measuredAt: new Date(end - (count - 1 - index) * stepMinutes * 60_000).toISOString(),
    };
  });
}
