import type { ManagedPatient } from './patient-store';
export const pathwayKinds = ['diabetes','hypertension','postoperative','bedbound','maternal','ckd','hemodialysis','peritoneal'] as const;
export type PathwayKind = typeof pathwayKinds[number];
export const pathwayNames: Record<PathwayKind, [string,string]> = { diabetes:['السكري','Diabetes'], hypertension:['ضغط الدم','Hypertension'], postoperative:['ما بعد الجراحة','Postoperative'], bedbound:['العناية بقلة الحركة','Bedbound care'], maternal:['الأم والطفل','Maternal & child'], ckd:['الكلى المزمنة','CKD'], hemodialysis:['الغسيل الدموي','Hemodialysis'], peritoneal:['الغسيل البريتوني','Peritoneal dialysis'] };
export type PeriodStatus = 'scheduled'|'active'|'extended'|'paused'|'completed'|'cancelled';
export interface StaffStamp { staffId: string; name: string; identityVerified: false; }
export interface CarePeriod { id: string; startDate: string; expectedEndDate?: string; actualEndDate?: string; isOngoing: boolean; periodStatus: PeriodStatus; reviewLeadDays: number; }
export interface CarePlan { approved: boolean; measurements: { glucose: boolean; bp: boolean; weight: boolean }; timing: string; tasks: string[]; education: string; symptoms: string; followUp: string; reviewConditions: string; }
export interface CarePathway { id: string; patientId: string; kind: PathwayKind; isEnabled: boolean; period: CarePeriod; plan: CarePlan; }
export interface CareAudit { id: string; pathwayId: string; at: string; action: string; reason: string; staff: StaffStamp; before: string; after: string; }
export interface Visit { id: string; patientId: string; at: string; label: string; staff: StaffStamp; }
export const emptyCarePlan = (): CarePlan => ({ approved:false, measurements:{glucose:false,bp:false,weight:false}, timing:'',tasks:[],education:'',symptoms:'',followUp:'',reviewConditions:'' });
export function periodErrors(p: CarePeriod): string[] {
 const out: string[]=[]; const start=Date.parse(p.startDate);
 if(!Number.isFinite(start)) out.push('START_REQUIRED');
 if(p.isOngoing && p.expectedEndDate) out.push('ONGOING_END_CONFLICT');
 if(!p.isOngoing && !p.expectedEndDate) out.push('END_REQUIRED');
 if(p.expectedEndDate && (!Number.isFinite(Date.parse(p.expectedEndDate)) || Date.parse(p.expectedEndDate)<start)) out.push('END_BEFORE_START');
 if(!Number.isInteger(p.reviewLeadDays)||p.reviewLeadDays<0) out.push('INVALID_REVIEW_DAYS');
 if(['completed','cancelled'].includes(p.periodStatus) && (!p.actualEndDate || !Number.isFinite(Date.parse(p.actualEndDate)) || Date.parse(p.actualEndDate)<start)) out.push('ACTUAL_END_REQUIRED');
 return out;
}
export function periodView(p: CarePeriod, today: string) {
 const start=Date.parse(p.startDate), current=Date.parse(today), end=Date.parse(p.actualEndDate??today);
 const closed=['completed','cancelled'].includes(p.periodStatus);
 return { durationDays:Number.isFinite(start)&&Number.isFinite(end)?Math.max(0,Math.floor((end-start)/86400000)):0, underReview:!closed && !!p.expectedEndDate && Date.parse(p.expectedEndDate)-current <= p.reviewLeadDays*86400000 && current>=start, scheduled:current<start };
}
export function availablePathways(p: ManagedPatient) { return (p.pathways??[]).filter(x=>x.isEnabled && !['completed','cancelled','paused'].includes(x.period.periodStatus)); }
export function approvedPathways(p: ManagedPatient, today=new Date().toISOString().slice(0,10)) { return availablePathways(p).filter(x=>x.plan.approved && x.period.periodStatus!=='scheduled' && Date.parse(x.period.startDate)<=Date.parse(today)); }
export function effectiveMeasures(p: ManagedPatient) { const plans=approvedPathways(p); return {glucose:!!p.measures?.glucose||plans.some(x=>x.plan.measurements.glucose),bp:!!p.measures?.bp||plans.some(x=>x.plan.measurements.bp)}; }
export function recordPathwayWeight(p:ManagedPatient, reading:NonNullable<ManagedPatient['pathwayWeights']>[number]):ManagedPatient {
 if(!Number.isFinite(reading.kg)||reading.kg<=0||!Number.isFinite(Date.parse(reading.at))||!approvedPathways(p,reading.at.slice(0,10)).some(x=>x.id===reading.pathwayId&&x.plan.measurements.weight)) return p;
 return {...p,pathwayWeights:[...(p.pathwayWeights??[]),reading]};
}
export function replacePathway(p: ManagedPatient, next: CarePathway, audit: CareAudit): ManagedPatient {
 if(next.patientId!==p.id || periodErrors(next.period).length || !audit.reason.trim() || !audit.staff.staffId.trim() || !audit.staff.name.trim()) return p;
 return {...p,pathways:[...(p.pathways??[]).filter(x=>x.id!==next.id),next],careAudit:[...(p.careAudit??[]),audit]};
}
