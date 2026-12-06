import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useLang } from '@/lib/lang-store';
import { tr } from '@/lib/i18n';
import { draftFollowUp, approvedFollowUp, type FollowUpPackage as Package } from '@/lib/care-engine';
import { patientStore, newId, type ManagedPatient } from '@/lib/patient-store';
export function FollowUpPackage({ patient, nurse = false }: { patient: ManagedPatient; nurse?: boolean }) {
  const en = useLang() === 'en'; const [draft,setDraft] = useState<Package | null>(null); const [values,setValues] = useState<Record<string,string>>({}); const [saved,setSaved] = useState(false);
  const pkg = draft ?? patient.followPackage ?? draftFollowUp(patient.name);
  if (!nurse && (!approvedFollowUp(patient.followPackage) || patient.careStatus === 'closed')) return null;
  return <section className="mt-5 border-y py-5"><h2 className="font-bold text-primary">{en ? 'Individual follow-up package' : 'حزمة المتابعة الفردية'}</h2>
    {nurse ? <div className="mt-3 space-y-3"><p className="text-xs text-muted-foreground">{en ? 'Draft until you approve it. All instructions are specific to this reviewer.' : 'مسودة حتى تعتمدها؛ جميع التعليمات خاصة بهذا المُراجع.'}</p>
      <label className="block text-sm">{en ? 'Package title' : 'عنوان الحزمة'}<input className="mt-1 w-full rounded-lg border p-2" value={pkg.title} onChange={e => setDraft({...pkg,title:e.target.value})} /></label>
      <label className="block text-sm">{en ? 'Follow-up items (one per line)' : 'بنود المتابعة (بند في كل سطر)'}<textarea className="mt-1 w-full rounded-lg border p-2" rows={4} value={pkg.fields.join('\n')} onChange={e => setDraft({...pkg,fields:e.target.value.split('\n')})} /></label>
      <label className="block text-sm">{en ? 'Personal instructions and contact criteria' : 'التعليمات الفردية ومعايير التواصل'}<textarea className="mt-1 w-full rounded-lg border p-2" rows={3} value={pkg.instructions} onChange={e => setDraft({...pkg,instructions:e.target.value})} /></label>
      <Button disabled={!pkg.fields.some(f => f.trim()) || !pkg.instructions.trim()} onClick={() => { const at=new Date().toISOString(); patientStore.patch(patient.id,p => ({...p,followPackage:{...pkg,fields:pkg.fields.filter(f=>f.trim()),approved:{at,by:'الممرض المسؤول'}},interventions:[...(p.interventions??[]),{id:newId(),at,by:'الممرض المسؤول',kind:'اعتماد حزمة المتابعة',text:pkg.title}]})); setDraft(null); setSaved(true); }}>{en ? 'Approve and show to reviewer' : 'اعتماد وإظهار للمُراجع'}</Button>
      {saved && <p role="status" className="text-sm text-primary">{en ? 'Package approved' : 'تم اعتماد الحزمة'}</p>}
    </div> : <form className="mt-3 space-y-3" onSubmit={e => {e.preventDefault(); patientStore.patch(patient.id,p=>({...p,packageEntries:[...(p.packageEntries??[]),{id:newId(),at:new Date().toISOString(),values,by:'المُراجع / المرافق'}]})); setSaved(true);}}><p className="font-semibold">{en ? tr(pkg.title) : pkg.title}</p><p data-no-translate className="whitespace-pre-wrap text-sm">{pkg.instructions}</p><div className="grid gap-3 sm:grid-cols-2">{pkg.fields.map(f=><label key={f} className="text-sm">{en?tr(f):f}<input required value={values[f]??''} onChange={e=>{setValues({...values,[f]:e.target.value});setSaved(false);}} className="mt-1 w-full rounded-lg border p-2" /></label>)}</div><Button type="submit">{en?'Save follow-up':'حفظ المتابعة'}</Button>{saved&&<p role="status" className="text-sm text-primary">{en?'Saved for your care team':'تم الحفظ لفريق الرعاية'}</p>}</form>}
    {(patient.packageEntries??[]).length>0 && <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold">{en?'Follow-up history':'سجل المتابعة الفردية'}</summary>{[...(patient.packageEntries??[])].reverse().map(r=><div key={r.id} className="mt-2 border-t py-2 text-sm"><p className="text-xs text-muted-foreground">{new Date(r.at).toLocaleString(en?'en-GB':'ar-SA')}</p>{Object.entries(r.values).map(([k,v])=><p key={k}><b>{en?tr(k):k}: </b><span data-no-translate>{v}</span></p>)}</div>)}</details>}
  </section>;
}
