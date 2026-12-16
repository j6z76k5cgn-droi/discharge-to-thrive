import type { StaffStamp } from './pathways';
export type SessionStatus = 'scheduled'|'checked-in'|'in-session'|'completed'|'missed'|'cancelled'|'rescheduled';
export interface RenalProtocol { approved: boolean; sbpDrop: number; mapDrop: number; lowSbp: number; lateMinutes: number; }
export interface DialysisObservation { id: string; at: string; phase: 'pre'|'intra'|'post'; sys: number; dia: number; symptoms: string; interventionNeeded: boolean; staff: StaffStamp; }
export interface RenalReview { id: string; at: string; note: string; staff: StaffStamp; }
export interface DialysisSession { id: string; patientId: string; pathwayId: string; periodId: string; scheduledAt: string; prescribedMinutes: number; status: SessionStatus; arrivedAt?: string; startAt?: string; endAt?: string; reason: string; preWeight?: number; postWeight?: number; fluidMl?: number; observations: DialysisObservation[]; reviews: RenalReview[]; staff: StaffStamp; previousScheduledAt?: string; }
export interface TargetWeightRecord { id: string; patientId: string; pathwayId: string; periodId: string; at: string; kg: number; reason: string; staff: StaffStamp; }
export function treatmentStats(s: DialysisSession) {
 const elapsed=s.startAt&&s.endAt?(Date.parse(s.endAt)-Date.parse(s.startAt))/60000:NaN;
 const actual=Number.isFinite(elapsed)&&elapsed>=0?elapsed:null;
 const prescribed=Number.isFinite(s.prescribedMinutes)&&s.prescribedMinutes>0?s.prescribedMinutes:null;
 return {actualMinutes:actual,differenceMinutes:actual!==null&&prescribed!==null?actual-prescribed:null,completionPct:actual!==null&&prescribed!==null?Math.round(actual/prescribed*100):null,early:actual!==null&&prescribed!==null&&actual<prescribed};
}
export function ufr(fluidMl: number, kg: number, actualMinutes: number): number|null { return [fluidMl,kg,actualMinutes].every(Number.isFinite)&&fluidMl>=0&&kg>0&&actualMinutes>0?fluidMl/(kg*actualMinutes/60):null; }
export function map(sys:number,dia:number) { return (sys+2*dia)/3; }
export function renalIndicators(s: DialysisSession, p: RenalProtocol): {observationId:string;at:string;kind:'drop'|'low';sysDrop:number;mapDrop:number}[] {
 if(!p.approved || ![p.sbpDrop,p.mapDrop,p.lowSbp].every(x=>Number.isFinite(x)&&x>0)) return [];
 return s.observations.filter(x=>x.phase==='intra').flatMap(x=>{
 const pre=s.observations.filter(o=>o.phase==='pre'&&Date.parse(o.at)<=Date.parse(x.at)).sort((a,b)=>b.at.localeCompare(a.at))[0];
 const sbp=pre?pre.sys-x.sys:0, delta=pre?map(pre.sys,pre.dia)-map(x.sys,x.dia):0;
 const base={observationId:x.id,at:x.at,sysDrop:sbp,mapDrop:delta};
 return [...(pre && (sbp>=p.sbpDrop||delta>=p.mapDrop) && (!!x.symptoms.trim()||x.interventionNeeded)?[{...base,kind:'drop' as const}]:[]),...(x.sys<p.lowSbp?[{...base,kind:'low' as const}]:[])];
 });
}
export function attendanceNeedsReview(s:DialysisSession,p:RenalProtocol,now:number) { return p.approved && Number.isFinite(p.lateMinutes) && p.lateMinutes>=0 && s.status==='scheduled' && !s.arrivedAt && now>Date.parse(s.scheduledAt)+p.lateMinutes*60000; }
export function sessionErrors(s:DialysisSession) {
 const errors:string[]=[];
 if(!Number.isFinite(Date.parse(s.scheduledAt))||!Number.isFinite(s.prescribedMinutes)||s.prescribedMinutes<=0) errors.push('SCHEDULE_REQUIRED');
 if(s.arrivedAt && !Number.isFinite(Date.parse(s.arrivedAt))) errors.push('INVALID_ARRIVAL');
 if(s.startAt && !s.arrivedAt) errors.push('ARRIVAL_REQUIRED');
 if(s.startAt && (!Number.isFinite(Date.parse(s.startAt)) || Date.parse(s.startAt)<Date.parse(s.arrivedAt??''))) errors.push('START_BEFORE_ARRIVAL');
 if(s.endAt && (!s.startAt||!Number.isFinite(Date.parse(s.endAt))||Date.parse(s.endAt)<Date.parse(s.startAt))) errors.push('END_BEFORE_START');
 if(s.status==='completed' && (!s.startAt||!s.endAt)) errors.push('TIMES_REQUIRED');
 if((treatmentStats(s).early || ['missed','cancelled','rescheduled'].includes(s.status))&&!s.reason.trim()) errors.push('REASON_REQUIRED');
 if(['checked-in','in-session'].includes(s.status)&&!s.arrivedAt) errors.push('ARRIVAL_REQUIRED');
 if(s.status==='in-session'&&!s.startAt) errors.push('START_REQUIRED');
 if([s.preWeight,s.postWeight].some(x=>x!==undefined&&(!Number.isFinite(x)||x<=0)) || (s.fluidMl!==undefined&&(!Number.isFinite(s.fluidMl)||s.fluidMl<0))) errors.push('INVALID_FLUID_DATA');
 if(s.observations.some(o=>!Number.isFinite(Date.parse(o.at))||![o.sys,o.dia].every(Number.isFinite)||o.sys<=o.dia||o.dia<=0)) errors.push('INVALID_OBSERVATION');
 return errors;
}
export function interdialyticGain(current:DialysisSession,previous?:DialysisSession) { return current.preWeight!==undefined&&previous?.postWeight!==undefined?current.preWeight-previous.postWeight:null; }
