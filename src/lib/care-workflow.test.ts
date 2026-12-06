import { describe, it, expect } from 'vitest';
import { inquiryPriority, replyToInquiry, validAppointment, setPlanStatus } from './care-workflow';
import { emptyPatient } from './patient-store';
import { approvedFollowUp, draftFollowUp } from './care-engine';
describe('care communication', () => {
  it('prioritizes emergency questions', () => expect(inquiryPriority('عندي نزيف')).toBe('urgent'));
  it('prioritizes follow-up questions', () => expect(inquiryPriority('تورم الجرح')).toBe('follow'));
  it('keeps routine requests routine', () => expect(inquiryPriority('أحتاج موعد')).toBe('routine'));
  it('delivers a nurse reply and records intervention', () => { const p = replyToInquiry({ ...emptyPatient(), inquiries: [{ id: 'q1', q: 'سؤال', at: '2026-12-06', matched: [] }] }, 'q1', 'تمت المراجعة', '2026-12-06T15:00:00Z'); expect(p.inquiries?.[0]?.reply?.text).toBe('تمت المراجعة'); expect(p.inquiries?.[0]?.answered).toBe(true); expect(p.interventions?.[0]?.kind).toBe('رد نصي'); });
  it('rejects past appointments', () => expect(validAppointment('2026-12-05T10:00', Date.parse('2026-12-06T10:00'))).toBe(false));
  it('accepts future appointments', () => expect(validAppointment('2026-12-07T10:00', Date.parse('2026-12-06T10:00'))).toBe(true));
  it('records ending a plan', () => { const p = setPlanStatus(emptyPatient(), 'closed', 'اكتملت المتابعة', '2026-12-06'); expect(p.careStatus).toBe('closed'); expect(p.interventions?.[0]?.text).toBe('اكتملت المتابعة'); });
  it('keeps individual packages nurse-approved', () => { const p = draftFollowUp('فهد'); expect(p.fields).toContain('التنميل'); expect(approvedFollowUp(p)).toBe(false); expect(approvedFollowUp({ ...p, approved: { by: 'الممرض', at: '2026-12-06' } })).toBe(true); });
  it('provides Saleh wound follow-up', () => expect(draftFollowUp('صالح').fields).toEqual(['حالة الجرح', 'الحرارة', 'الغثيان', 'الاصفرار']));
  it('provides Noura breathing follow-up', () => expect(draftFollowUp('نورة').fields).toEqual(['التنفس', 'البلغم', 'السكر', 'الضغط', 'الأكسجين']));
});