import { describe,it,expect } from 'vitest';
import { analyze,patients } from './midad-data';
import { evaluatePatientStatus } from './risk-engine';
import { classifySymptoms } from './symptoms-engine';
import { classifyBP,classifyGlucose } from './vitals-engine';
describe('unchanged clinical engines',()=>{
 it('preserves Saleh score, factors and escalation',()=>{const p=patients.find(p=>p.id==='saleh')!;const a=analyze(p);expect(a.risk.score).toBe(69);expect(a.risk.factors).toEqual({S:78,I:70,M:50,P:70});expect(a.status).toBe('urgent');expect(a.recommendation).toBe('يوصى بالاتصال المباشر بالمريض فوراً وطلب مراجعة المستشفى/الطوارئ.');});
 it('critical symptoms override aggregate risk',()=>expect(evaluatePatientStatus({symptoms:[{name:'ضيق التنفس'}],adherencePct:100,pain:0}).critical).toBe(true));
 it('preserves symptom tiers and score threshold',()=>{expect(classifySymptoms([{name:'ضيق التنفس'}],0).tier).toBe('EMERGENCY');expect(classifySymptoms([{name:'غثيان'}],60).tier).toBe('HOME');expect(classifySymptoms([{name:'غثيان'}],61).tier).toBe('URGENT');});
 it('preserves fasting glucose boundaries',()=>{expect(classifyGlucose('صائم',130).level).toBe('normal');expect(classifyGlucose('صائم',131).level).toBe('warn');expect(classifyGlucose('صائم',181).level).toBe('danger');});
 it('preserves BP boundaries',()=>{expect(classifyBP(120,80).level).toBe('normal');expect(classifyBP(130,80).level).toBe('warn');expect(classifyBP(180,80).level).toBe('danger');});
});