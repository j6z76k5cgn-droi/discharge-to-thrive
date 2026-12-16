import { useEffect, useState } from 'react';
import { useLang } from '@/lib/lang-store';
import { approvedPathways, pathwayNames, recordPathwayWeight } from '@/lib/pathways';
import { patientStore, newId, type ManagedPatient } from '@/lib/patient-store';

export function ReviewerCarePlans({ patient, readOnly }: { patient: ManagedPatient; readOnly: boolean }) {
  const en = useLang() === 'en';
  const [day, setDay] = useState('');
  const [weights, setWeights] = useState<Record<string,string>>({});
  useEffect(() => setDay(new Date().toISOString().slice(0, 10)), []);
  const paths = approvedPathways(patient);
  if (!paths.length) return null;
  return <section className="card-surface mt-4 p-5" data-testid="reviewer-care-plans">
    <h2 className="font-bold text-primary">{en ? 'Your approved care plans' : 'خطط رعايتك المعتمدة'}</h2>
    {paths.map(path => <article key={path.id} className="mt-3 rounded-xl border p-4">
      <h3 className="font-semibold">{pathwayNames[path.kind][en ? 1 : 0]}</h3>
      <p className="mt-1 text-sm">{path.period.startDate} · {path.period.isOngoing ? (en ? 'Ongoing care' : 'رعاية مستمرة') : path.period.expectedEndDate}</p>
      {(['timing', 'education', 'symptoms', 'followUp', 'reviewConditions'] as const).map((field, i) => path.plan[field] && <p key={field} className="mt-2 whitespace-pre-wrap text-sm"><b>{(en ? ['Monitoring', 'Education', 'Symptoms to monitor', 'Follow-up', 'Review conditions'] : ['القياسات', 'التثقيف', 'الأعراض المطلوب متابعتها', 'المتابعة', 'شروط المراجعة'])[i]}: </b>{path.plan[field]}</p>)}
      {path.plan.measurements.weight && <div className="mt-3 rounded-lg bg-secondary p-3">
        <label className="block text-sm font-semibold">{en ? 'Weight (kg)' : 'الوزن (kg)'}<input type="number" min="0.1" step="any" disabled={readOnly} value={weights[path.id]??''} onChange={e=>setWeights({...weights,[path.id]:e.target.value})} className="mt-2 w-full rounded-lg border bg-background p-2" /></label>
        <button disabled={readOnly||!weights[path.id]||!Number.isFinite(Number(weights[path.id]))||Number(weights[path.id])<=0} className="btn mt-2 bg-primary text-primary-foreground" onClick={()=>{patientStore.patch(patient.id,p=>recordPathwayWeight(p,{id:newId(),pathwayId:path.id,at:new Date().toISOString(),kg:Number(weights[path.id]),by:en?'Reviewer':'المُراجع'}));setWeights({...weights,[path.id]:''});}}>{en?'Save weight reading':'حفظ قراءة الوزن'}</button>
        {patient.pathwayWeights?.filter(r=>r.pathwayId===path.id).slice(-3).map(r=><p key={r.id} className="mt-2 text-sm">{r.kg} kg · {r.at.slice(0,16).replace('T',' ')} · {r.by}</p>)}
      </div>}
      {path.plan.tasks.map((task, i) => {
        const key = `${day}|pathway:${path.id}|${i}|${task}`;
        return task.trim() && <label key={key} className="mt-2 flex items-start gap-2 text-sm">
          <input type="checkbox" disabled={readOnly || !day} checked={!!patient.tasksDone?.[key]} onChange={e => patientStore.setTasks(patient.id, { ...patient.tasksDone, [key]: e.target.checked })} />
          <span className="whitespace-pre-wrap">{task}</span>
        </label>;
      })}
    </article>)}
  </section>;
}