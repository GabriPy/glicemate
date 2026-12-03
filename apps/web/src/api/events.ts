import { apiRequest } from '@/lib/api';

export type InsulinKind = 'bolus' | 'basal' | 'correction' | 'other';

export interface InsulinDose {
  id: string;
  units: number;
  kind: string;
  note: string | null;
  takenAt: string;
}

export interface CarbEntry {
  id: string;
  grams: number;
  note: string | null;
  takenAt: string;
}

export interface NoteEntry {
  id: string;
  text: string;
  takenAt: string;
}

export type TimelineItemType = 'insulin' | 'carbs' | 'note';

export interface TimelineItem {
  id: string;
  type: TimelineItemType;
  at: string;
  units?: number;
  kind?: string;
  grams?: number;
  text?: string;
  note?: string;
}

export interface RangeParams {
  from?: string;
  to?: string;
  limit?: number;
}

function toQuery(params: RangeParams): string {
  const search = new URLSearchParams();
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export interface InsulinPayload {
  units: number;
  kind: InsulinKind;
  note?: string;
  takenAt: string;
}

export interface CarbPayload {
  grams: number;
  note?: string;
  takenAt: string;
}

export interface NotePayload {
  text: string;
  takenAt: string;
}

export const eventsApi = {
  listInsulin: (params: RangeParams = {}) =>
    apiRequest<{ doses: InsulinDose[] }>(`/events/insulin${toQuery(params)}`),

  createInsulin: (payload: InsulinPayload) =>
    apiRequest<{ dose: InsulinDose }>('/events/insulin', {
      method: 'POST',
      body: payload,
    }),

  updateInsulin: (id: string, payload: Partial<InsulinPayload>) =>
    apiRequest<{ dose: InsulinDose }>(`/events/insulin/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  deleteInsulin: (id: string) =>
    apiRequest<{ ok: true }>(`/events/insulin/${id}`, { method: 'DELETE' }),

  listCarbs: (params: RangeParams = {}) =>
    apiRequest<{ entries: CarbEntry[] }>(`/events/carbs${toQuery(params)}`),

  createCarbs: (payload: CarbPayload) =>
    apiRequest<{ entry: CarbEntry }>('/events/carbs', {
      method: 'POST',
      body: payload,
    }),

  updateCarbs: (id: string, payload: Partial<CarbPayload>) =>
    apiRequest<{ entry: CarbEntry }>(`/events/carbs/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  deleteCarbs: (id: string) =>
    apiRequest<{ ok: true }>(`/events/carbs/${id}`, { method: 'DELETE' }),

  listNotes: (params: RangeParams = {}) =>
    apiRequest<{ notes: NoteEntry[] }>(`/events/notes${toQuery(params)}`),

  createNote: (payload: NotePayload) =>
    apiRequest<{ note: NoteEntry }>('/events/notes', {
      method: 'POST',
      body: payload,
    }),

  updateNote: (id: string, payload: Partial<NotePayload>) =>
    apiRequest<{ note: NoteEntry }>(`/events/notes/${id}`, {
      method: 'PATCH',
      body: payload,
    }),

  deleteNote: (id: string) =>
    apiRequest<{ ok: true }>(`/events/notes/${id}`, { method: 'DELETE' }),

  timeline: (params: RangeParams = {}) =>
    apiRequest<{ items: TimelineItem[] }>(`/events/timeline${toQuery(params)}`),
};
