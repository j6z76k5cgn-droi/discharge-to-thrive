import { useState } from 'react';
import { MessageCircle, Send, CalendarDays, Bell, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useLang } from '@/lib/lang-store';
import { patientStore, newId, usePatients, type ManagedPatient } from '@/lib/patient-store';
import { inquiryPriority, replyToInquiry, validAppointment } from '@/lib/care-workflow';
import { tr } from '@/lib/i18n';

export function MessageComposer({ patient }: { patient: ManagedPatient }) {
  const en = useLang() === 'en';
  const [text, setText] = useState(''); const [sent, setSent] = useState(false);
  return <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); if (!text.trim()) return; const q = text.trim(); patientStore.patch(patient.id, p => ({ ...p, inquiries: [...(p.inquiries ?? []), { id: newId(), at: new Date().toISOString(), q, matched: [], escalated: true, priority: inquiryPriority(q) }] })); setText(''); setSent(true); }}>
    <label className="block text-start text-sm">{en ? 'Message to the on-call nurse' : 'رسالة للممرضة المناوبة'}<textarea required value={text} onChange={e => { setText(e.target.value); setSent(false); }} className="mt-2 w-full rounded-lg border bg-background p-3" rows={3} /></label>
    <Button type="submit" disabled={!text.trim()} className="w-full"><Send className="size-4" />{en ? 'Send message' : 'إرسال الرسالة'}</Button>
    {sent && <p role="status" className="text-sm text-primary">{en ? 'Your question has been sent to the on-call nurse.' : 'تم إرسال السؤال إلى الممرض المناوب.'}</p>}
  </form>;
}
export function ReviewerUpdates({ patient, readOnly = false }: { patient: ManagedPatient; readOnly?: boolean }) {
  const en = useLang() === 'en';
  const qs = (patient.inquiries ?? []).filter(q => q.escalated);
  const appointments = patient.appointments ?? [];
  if (!qs.length && !appointments.length && !patient.careStatus) return null;
  return <section className="mt-4 border-y py-4" aria-label={en ? 'Care team updates' : 'تحديثات فريق الرعاية'}>
    <h2 className="mb-3 flex items-center gap-2 font-bold text-primary"><Bell className="size-5" />{en ? 'Care team updates' : 'تحديثات فريق الرعاية'}</h2>
    {patient.careStatus && <p className="mb-3 text-sm">{en ? 'Care plan: ' : 'حالة الخطة: '}{en ? ({ active: 'Active', referred: 'Referred', closed: 'Completed' }[patient.careStatus]) : ({ active: 'نشطة', referred: 'تمت الإحالة', closed: 'انتهت المتابعة' }[patient.careStatus])}{patient.careUntil ? ` · ${patient.careUntil}` : ''}</p>}
    <div className="grid gap-3 md:grid-cols-2">{appointments.map(a => <article key={a.id} className="rounded-lg border border-primary/40 bg-secondary p-4">
      <h3 className="flex items-center gap-2 font-bold"><CalendarDays className="size-5" />{en ? 'Hospital review appointment' : 'موعد مراجعة المستشفى'}</h3>
      <p data-no-translate className="mt-2">{a.clinic}</p><p className="text-sm">{new Date(a.when).toLocaleString(en ? 'en-GB' : 'ar-SA')}</p><p data-no-translate className="mt-2 whitespace-pre-wrap text-sm">{a.instructions}</p>
      {a.confirmed ? <p className="mt-3 font-semibold text-primary">{en ? 'Attendance confirmed' : 'تم تأكيد الحضور'}</p> : <Button disabled={readOnly} className="mt-3" onClick={() => patientStore.patch(patient.id, p => ({ ...p, appointments: (p.appointments ?? []).map(x => x.id === a.id ? { ...x, confirmed: new Date().toISOString() } : x) }))}>{en ? 'Confirm attendance' : 'تأكيد الحضور'}</Button>}
    </article>)}</div>
    {qs.length > 0 && <div className="mt-3 space-y-3">{[...qs].reverse().map(q => <article key={q.id} className="rounded-lg border p-3 text-sm">
      <p data-no-translate className="whitespace-pre-wrap">{q.q}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(q.at).toLocaleString(en ? 'en-GB' : 'ar-SA')}</p>
      {q.reply ? <div className="mt-2 border-s-4 border-primary bg-secondary p-3"><b>{en ? 'On-call nurse reply' : 'رد الممرض المناوب'}</b><p data-no-translate className="mt-1 whitespace-pre-wrap">{q.reply.text}</p><p className="mt-1 text-xs">{new Date(q.reply.at).toLocaleString(en ? 'en-GB' : 'ar-SA')}</p></div> : <p className="mt-2 text-muted-foreground">{en ? 'Waiting for the on-call nurse' : 'بانتظار رد الممرض المناوب'}</p>}
    </article>)}</div>}
  </section>;
}
export function OnCallQuestions() {
  const en = useLang() === 'en'; const list = usePatients(); const [showAll, setShowAll] = useState(false);
  const rows = list.flatMap(p => (p.inquiries ?? []).filter(q => q.escalated && (showAll || !q.answered)).map(q => ({ p, q })));
  rows.sort((a,b) => ['urgent','follow','routine'].indexOf(a.q.priority ?? inquiryPriority(a.q.q)) - ['urgent','follow','routine'].indexOf(b.q.priority ?? inquiryPriority(b.q.q)));
  return <section className="mt-8 border-t pt-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold text-primary"><MessageCircle className="size-5" />{en ? 'On-call nurse inbox' : 'أسئلة محوّلة للممرض المناوب'} ({rows.length})</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} />{en ? 'Include answered' : 'إظهار الأسئلة المجابة'}</label></div>
    {!rows.length && <p className="mt-3 text-sm text-muted-foreground">{en ? 'No questions awaiting a reply.' : 'لا توجد أسئلة بانتظار الرد.'}</p>}
    <div className="mt-4 space-y-4">{rows.map(({p,q}) => <InquiryReply key={q.id} patient={p} inquiry={q} />)}</div>
  </section>;
}
function InquiryReply({ patient, inquiry }: { patient: ManagedPatient; inquiry: NonNullable<ManagedPatient['inquiries']>[number] }) {
  const en = useLang() === 'en'; const [text, setText] = useState(''); const priority = inquiry.priority ?? inquiryPriority(inquiry.q);
  const templates = en ? ['Your message has been received; I will contact you to review your condition.', 'Please record your symptoms and measurements in My health.', 'Please follow the instructions in your approved care plan.'] : ['وصلت رسالتك؛ سأتواصل معك لمراجعة حالتك.', 'يرجى تسجيل الأعراض والقياسات في صفحة صحتي.', 'يرجى اتباع التعليمات في خطة الرعاية المعتمدة.'];
  return <article className="rounded-lg border bg-card p-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><b>{en ? tr(patient.name) : patient.name}</b><select aria-label={en ? 'Question priority' : 'أولوية السؤال'} value={priority} className="rounded border bg-secondary p-1" onChange={e => patientStore.patch(patient.id, p => ({ ...p, inquiries: (p.inquiries ?? []).map(q => q.id === inquiry.id ? { ...q, priority: e.target.value as typeof priority } : q) }))}>{(['urgent','follow','routine'] as const).map(k => <option key={k} value={k}>{en ? ({ urgent:'🔴 Urgent', follow:'🟡 Follow-up', routine:'🟢 Routine' }[k]) : ({ urgent:'🔴 عاجل', follow:'🟡 متابعة', routine:'🟢 روتيني' }[k])}</option>)}</select></div>
    <p className="mt-1 text-xs text-muted-foreground">{new Date(inquiry.at).toLocaleString(en ? 'en-GB' : 'ar-SA')}</p><p data-no-translate className="mt-2 whitespace-pre-wrap">{inquiry.q}</p>
    {priority === 'urgent' && <p className="mt-2 font-semibold text-destructive">{en ? 'Potential emergency — call 997, do not wait for a message.' : 'قد تكون حالة طارئة — اتصل 997 ولا تنتظر الرسائل.'}</p>}
    {inquiry.reply ? <p data-no-translate className="mt-3 bg-secondary p-3 whitespace-pre-wrap">{inquiry.reply.text}</p> : <form className="mt-3 space-y-2" onSubmit={e => { e.preventDefault(); patientStore.patch(patient.id, p => replyToInquiry(p, inquiry.id, text, new Date().toISOString())); setText(''); }}>
      <select aria-label={en ? 'Reply template' : 'قالب الرد'} className="w-full rounded-lg border bg-background p-2" value="" onChange={e => setText(e.target.value)}><option value="">{en ? 'Choose a reply template' : 'اختر قالب رد'}</option>{templates.map(t => <option key={t}>{t}</option>)}</select>
      <textarea aria-label={en ? 'Nurse reply' : 'رد الممرض'} rows={3} required value={text} onChange={e => setText(e.target.value)} className="w-full rounded-lg border bg-background p-2" />
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!text.trim()}><Send className="size-4" />{en ? 'Send reply' : 'إرسال الرد'}</Button><Button asChild variant="outline"><a href={`tel:${patient.phone}`}><Phone className="size-4" />{en ? 'Call' : 'اتصال'}</a></Button></div>
    </form>}
  </article>;
}
export function AppointmentDialog({ patient, onClose }: { patient: ManagedPatient; onClose: () => void }) {
  const en = useLang() === 'en'; const [clinic,setClinic] = useState(''); const [when,setWhen] = useState(''); const [instructions,setInstructions] = useState(''); const [error,setError] = useState(false);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto" dir={en ? 'ltr' : 'rtl'}><DialogTitle>{en ? 'Book hospital review' : 'حجز موعد مراجعة المستشفى'}</DialogTitle><DialogDescription>{en ? 'The appointment will appear in the reviewer’s care updates.' : 'يظهر الموعد في تحديثات فريق الرعاية لدى المُراجع.'}</DialogDescription>
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (!validAppointment(when, Date.now())) { setError(true); return; } const at = new Date().toISOString(); patientStore.patch(patient.id,p => ({ ...p, appointments:[...(p.appointments ?? []),{id:newId(),at,clinic:clinic.trim(),when,instructions:instructions.trim()}],interventions:[...(p.interventions ?? []),{id:newId(),at,by:'الممرض المسؤول',kind:'طلب مراجعة المستشفى',text:`${clinic} · ${when} · ${instructions}`}] })); onClose(); }}>
      <label className="block text-sm">{en ? 'Clinic' : 'العيادة'}<input required value={clinic} onChange={e => setClinic(e.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label>
      <label className="block text-sm">{en ? 'Date and time' : 'التاريخ والوقت'}<input required type="datetime-local" value={when} onChange={e => { setWhen(e.target.value); setError(false); }} className="mt-1 w-full rounded-lg border p-2" /></label>
      <label className="block text-sm">{en ? 'Instructions' : 'التوجيهات'}<textarea value={instructions} onChange={e => setInstructions(e.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label>
      {error && <p role="alert" className="text-sm text-destructive">{en ? 'Choose a future date and time.' : 'اختر تاريخًا ووقتًا في المستقبل.'}</p>}
      <Button type="submit" className="w-full"><CalendarDays className="size-4" />{en ? 'Save appointment and notify' : 'حفظ الموعد وإشعار المُراجع'}</Button>
    </form>
  </DialogContent></Dialog>;
}
