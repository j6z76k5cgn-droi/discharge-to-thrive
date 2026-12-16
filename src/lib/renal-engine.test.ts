import { describe,it,expect } from 'vitest';
import { attendanceNeedsReview,interdialyticGain,renalIndicators,sessionErrors,treatmentStats,ufr,type DialysisSession } from './renal-engine';
const staff={staffId:'RN',name:'Nurse',identityVerified:false as const};
const session:DialysisSession={id:'s',patientId:'p',pathwayId:'a',periodId:'period',scheduledAt:'2026-01-01T08:00',prescribedMinutes:240,status:'completed',arrivedAt:'2026-01-01T07:50',startAt:'2026-01-01T08:00',endAt:'2026-01-01T11:00',reason:'Reviewed shortening',observations:[],reviews:[],staff};
const protocol={approved:true,sbpDrop:20,mapDrop:10,lowSbp:90,lateMinutes:15};
describe('renal monitoring, not diagnosis',()=>{
 it('uses per-session prescribed duration',()=>{expect(treatmentStats(session)).toEqual({actualMinutes:180,differenceMinutes:-60,completionPct:75,early:true});expect(treatmentStats({...session,prescribedMinutes:180}).early).toBe(false);});
 it('computes UFR without a diagnostic cutoff',()=>{expect(ufr(2100,70,180)).toBe(10);expect(ufr(2100,70,0)).toBeNull();});
 it('requires an approved protocol',()=>expect(renalIndicators({...session,observations:[{id:'low',at:'2026-01-01T09:00',phase:'intra',sys:85,dia:50,symptoms:'',interventionNeeded:false,staff}]},{...protocol,approved:false})).toEqual([]));
 it('drop needs symptoms or intervention',()=>{const pre={id:'pre',at:'2026-01-01T08:00',phase:'pre' as const,sys:130,dia:80,symptoms:'',interventionNeeded:false,staff};const intra={...pre,id:'intra',at:'2026-01-01T09:00',phase:'intra' as const,sys:110,dia:70};expect(renalIndicators({...session,observations:[pre,intra]},protocol)).toEqual([]);expect(renalIndicators({...session,observations:[pre,{...intra,symptoms:'دوخة'}]},protocol)[0]?.kind).toBe('drop');});
 it('a later baseline cannot justify an earlier drop',()=>expect(renalIndicators({...session,observations:[{id:'pre',at:'2026-01-01T10:00',phase:'pre',sys:130,dia:80,symptoms:'',interventionNeeded:false,staff},{id:'intra',at:'2026-01-01T09:00',phase:'intra',sys:110,dia:70,symptoms:'دوخة',interventionNeeded:false,staff}]},protocol)).toEqual([]));
 it('low SBP indicates review even without a baseline',()=>expect(renalIndicators({...session,observations:[{id:'low',at:'2026-01-01T09:00',phase:'intra',sys:89,dia:50,symptoms:'',interventionNeeded:false,staff}]},protocol)[0]?.kind).toBe('low'));
 it('attendance review never marks missed automatically',()=>{const s={...session,status:'scheduled' as const};delete s.arrivedAt;expect(attendanceNeedsReview(s,protocol,Date.parse('2026-01-01T08:16'))).toBe(true);expect(s.status).toBe('scheduled');});
 it('shortening and absence require recorded reasons',()=>{expect(sessionErrors({...session,reason:''})).toContain('REASON_REQUIRED');expect(sessionErrors({...session,status:'missed',reason:''})).toContain('REASON_REQUIRED');});
 it('rejects reversed treatment times',()=>expect(sessionErrors({...session,endAt:'2026-01-01T07:00'})).toContain('END_BEFORE_START'));
 it('computes weight gain between sessions',()=>expect(interdialyticGain({...session,preWeight:73},{...session,postWeight:70})).toBe(3));
});