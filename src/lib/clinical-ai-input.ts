import { patients } from './midad-data';
import type { SyntheticInput } from './clinical-ai-types';
/** Never reads patient-store, browser input, identities or mutable records. */
export function salehSyntheticInput(): SyntheticInput {
  const saleh = patients.find(p => p.id === 'saleh');
  if (!saleh) throw new Error('SYNTHETIC_FIXTURE_MISSING');
  return { fixture: 'saleh-synthetic-v1', logs: saleh.logs.map(l => ({
    day: l.day, pain: l.pain, painSite: l.painSite, temp: l.temp,
    medsTaken: l.medsTaken, medsTotal: l.medsTotal, medTimes: [...l.medTimes],
    symptoms: [...l.symptoms], notes: l.notes,
    ...(l.missedReason ? { missedReason: l.missedReason } : {}),
  })) };
}
