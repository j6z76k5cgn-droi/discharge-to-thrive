import type { ManagedPatient } from './patient-store';
export type Priority = 'urgent' | 'follow' | 'routine';
export interface Inquiry { id: string; at: string; q: string; matched: string[]; escalated?: boolean; answered?: boolean; priority?: Priority; reply?: { text: string; at: string; by: string }; }
export interface Appointment { id: string; at: string; clinic: string; when: string; instructions: string; confirmed?: string; }
export interface Intervention { id: string; at: string; by: string; kind: string; text: string; day?: number; }
export function inquiryPriority(text: string): Priority {
  if (/نزيف|إغماء|اغماء|ضيق.*تنفس|ألم.*صدر|chest pain|bleeding|faint|can.?t breathe/i.test(text)) return 'urgent';
  if (/ألم|الم|حرارة|جرح|تورم|دواء|جرعة|pain|fever|wound|swelling|dose/i.test(text)) return 'follow';
  return 'routine';
}
export function replyToInquiry(p: ManagedPatient, id: string, text: string, at: string): ManagedPatient {
  if (!text.trim() || !p.inquiries?.some(q => q.id === id)) return p;
  return { ...p, inquiries: p.inquiries.map(q => q.id === id ? { ...q, answered: true, reply: { text: text.trim(), at, by: 'الممرض المناوب' } } : q), interventions: [...(p.interventions ?? []), { id: `reply-${id}-${at}`, at, by: 'الممرض المناوب', kind: 'رد نصي', text: text.trim() }] };
}
export function validAppointment(when: string, now: number): boolean { return Number.isFinite(Date.parse(when)) && Date.parse(when) > now; }
export function setPlanStatus(p: ManagedPatient, status: 'active' | 'referred' | 'closed', text: string, at: string, until?: string): ManagedPatient {
  return { ...p, careStatus: status, ...(until ? { careUntil: until } : {}), interventions: [...(p.interventions ?? []), { id: `plan-${at}`, at, by: 'الممرض المسؤول', kind: status === 'closed' ? 'إنهاء الخطة' : status === 'referred' ? 'إحالة' : 'تمديد الخطة', text }] };
}