import { domains, calc, type Ans, type Q } from './readiness-engine';
import type { PathwayKind, StaffStamp } from './pathways';
export interface ReadinessRecord { id:string; patientId:string; pathwayId:string; visitId:string; at:string; staff:StaffStamp; answers:Record<string,Ans>; score:number; safetyConcerns:string[]; }
const topics:Record<PathwayKind,string[]>={diabetes:['طريقة قياس السكر وتوثيق القراءات','فهم خطة العلاج وعلامات انخفاض وارتفاع السكر المعتمدة'],hypertension:['طريقة قياس ضغط الدم وتوثيق القراءات','فهم علامات الخطر المحددة من الفريق'],postoperative:['العناية بالجرح وتغيير الضمادات','فهم علامات العدوى المعتمدة'],bedbound:['فهم خطة تغيير الوضعية المعتمدة','العناية بالجلد وفق خطة الفريق'],maternal:['احتياجات الأم والطفل حسب المرحلة','فهم علامات الخطر والمتابعة المحددة'],ckd:['فهم خطة رعاية الكلى','متابعة الأعراض والتعليمات المعتمدة'],hemodialysis:['فهم جدول الغسيل والمدة الموصوفة','العناية بالوصلة أو القسطرة وفق تعليمات الفريق'],peritoneal:['فهم جدول التبادلات الموصوف','العناية بالقسطرة وملاحظة علامات العدوى']};
export function readinessDomains(kind:PathwayKind) { return domains.map(d=>d.id==='HOME_CARE_SKILLS'?{...d,qs:[...d.qs,...topics[kind].map((text,i):Q=>({id:`${kind}_${i}`,text}))]}:d); }
/** Same weighted average and N/A exclusion as legacy calc; specialized skills stay within the 15% domain. */
export function calcReadiness(kind:PathwayKind,answers:Record<string,Ans>) {
 const ds=readinessDomains(kind); let sum=0,weight=0;
 const perDomain:Record<string,number|null>={};
 for(const d of ds) { const valid=d.qs.map(q=>answers[q.id]).filter((a):a is Exclude<Ans,'N_A'>=>a==='YES'||a==='PARTIAL'||a==='NO'); if(!valid.length) {perDomain[d.id]=null;continue;} const average=valid.reduce((t,a)=>t+(a==='YES'?100:a==='PARTIAL'?50:0),0)/valid.length;perDomain[d.id]=Math.round(average);sum+=average*d.weight;weight+=d.weight; }
 return {...calc(answers),perDomain,score:weight?Math.round(sum/weight):0,complete:ds.every(d=>d.qs.every(q=>!!answers[q.id]))};
}
