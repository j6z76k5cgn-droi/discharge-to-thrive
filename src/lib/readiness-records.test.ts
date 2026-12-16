import { describe,it,expect } from 'vitest';
import { calc,domains,type Ans } from './readiness-engine';
import { calcReadiness,readinessDomains } from './readiness-records';
describe('readiness scoring preservation',()=>{
 it('keeps the seven weights',()=>expect(domains.map(d=>d.weight)).toEqual([.25,.2,.15,.15,.1,.1,.05]));
 it('N/A excludes questions without granting points',()=>{expect(calc({STAB_01:'NO',STAB_02:'N_A'}).score).toBe(0);expect(calc({STAB_01:'YES',STAB_02:'N_A'}).score).toBe(100);expect(calc({STAB_01:'N_A'}).score).toBe(0);});
 it('specialized N/A preserves legacy results',()=>{const answers=Object.fromEntries(domains.flatMap(d=>d.qs.map(q=>[q.id,'PARTIAL']))) as Record<string,Ans>;expect(calcReadiness('diabetes',{...answers,diabetes_0:'N_A',diabetes_1:'N_A'}).score).toBe(calc(answers).score);});
 it('specialized skills stay within the 15% domain',()=>{const answers=Object.fromEntries(readinessDomains('diabetes').flatMap(d=>d.qs.map(q=>[q.id,'YES']))) as Record<string,Ans>;const r=calcReadiness('diabetes',{...answers,diabetes_0:'NO',diabetes_1:'NO'});expect(r.score).toBe(93);expect(r.perDomain['HOME_CARE_SKILLS']).toBe(50);expect(r.complete).toBe(true);});
 it('safety remains independent of overall score',()=>{const answers=Object.fromEntries(readinessDomains('hemodialysis').flatMap(d=>d.qs.map(q=>[q.id,'YES']))) as Record<string,Ans>;expect(calcReadiness('hemodialysis',{...answers,MED_01:'NO'}).concerns).toHaveLength(1);});
 it('requires every specialized answer',()=>expect(calcReadiness('diabetes',{}).complete).toBe(false));
});