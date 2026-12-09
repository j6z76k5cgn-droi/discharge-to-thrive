import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Sparkles, Check, X, LoaderCircle } from 'lucide-react';
import { Button } from './ui/button';
import { generateClinicalSummary } from '@/lib/clinical-ai.functions';
import type { ClinicalDraft, SummaryResult } from '@/lib/clinical-ai-types';
import { approveAISummary } from '@/lib/clinical-ai-grounding';
import { salehSyntheticInput } from '@/lib/clinical-ai-input';
import { patientStore, type ManagedPatient } from '@/lib/patient-store';
import { useLang } from '@/lib/lang-store';
const errors: Record<Extract<SummaryResult, { ok: false }>['error'], string> = {
  PREVIEW_ONLY: 'التلخيص متاح في المعاينة الداخلية فقط حتى إضافة مصادقة حقيقية.', KEY_MISSING: 'مفتاح خدمة التلخيص غير متاح في بيئة السيرفر.', RATE_LIMIT: 'تم بلوغ حد الاختبار؛ انتظر دقيقة. الحد المحلي خمسة طلبات يوميًا.', KEY_REJECTED: 'تعذر السماح بالاتصال بالخدمة.', MODEL_UNAVAILABLE: 'النموذج غير متاح.', QUOTA: 'الحصة المجانية غير متاحة حاليًا؛ لم تتم إعادة المحاولة.', PROVIDER_UNAVAILABLE: 'تعذر الاتصال بخدمة التلخيص؛ لم تتم إعادة المحاولة.', INVALID_OUTPUT: 'لم يصل ملخص مهيكل صالح؛ لم تتم إعادة المحاولة.',
};
export function ClinicalAISummary({ patient }: { patient: ManagedPatient }) {
  const en = useLang() === 'en';
  const generate = useServerFn(generateClinicalSummary);
  const [draft, setDraft] = useState<ClinicalDraft | null>(null);
  const [text, setText] = useState(''), [reviewer, setReviewer] = useState('');
  const [busy, setBusy] = useState(false), [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState('');
  const blocked = draft?.grounding.some(g => !g.valid) ?? true;
  async function run() {
    if (busy) return;
    setBusy(true); setMessage(''); setReviewed(false); setDraft(null); setText('');
    try {
      const result = await generate({ data: { fixture: 'saleh-synthetic-v1' } });
      if (!result.ok) { setMessage(en ? `Summary unavailable (${result.error}); no retry was made.` : errors[result.error]); return; }
      setDraft(result.draft); setText(result.draft.summary.claims.map(c => c.statement).join('\n\n'));
    } catch { setMessage(en ? 'Summary unavailable; no retry was made.' : 'تعذر التلخيص؛ لم تتم إعادة المحاولة.'); }
    finally { setBusy(false); }
  }
  function approve() {
    if (!draft) return;
    const record = approveAISummary(draft, text, reviewer, reviewed, new Date().toISOString(), salehSyntheticInput().logs);
    if (!record) { setMessage(en ? 'Approval blocked: check evidence and review confirmation.' : 'تعذر الاعتماد: تحقق من الأدلة والنص وتأكيد المراجعة.'); return; }
    patientStore.patch(patient.id, p => ({ ...p, interventions: [...(p.interventions ?? []), record] }));
    setDraft(null); setText(''); setReviewed(false);
    setMessage(en ? 'Human-reviewed AI-assisted summary saved.' : 'تم حفظ الملخص التوثيقي بمساعدة AI بعد المراجعة البشرية.');
  }
  return <section data-no-translate className="mt-6 border-y py-5" dir={en ? 'ltr' : 'rtl'}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold text-primary">{en ? 'AI-assisted clinical summary · synthetic Saleh' : 'ملخص سريري بمساعدة AI · صالح التجريبي'}</h2><Button onClick={run} disabled={busy || !!draft || !import.meta.env.DEV}>{busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Sparkles />}{en ? 'Generate draft' : 'توليد المسودة'}</Button></div>
    <p className="mt-2 text-sm text-muted-foreground">{en ? 'Synthetic records only · documentation draft, not a diagnosis or clinical decision · demo reviewer identity is not authenticated.' : 'سجلات اصطناعية فقط · مسودة توثيقية وليست تشخيصًا أو قرارًا سريريًا · هوية المراجع التمريضي تجريبية وغير موثقة.'}</p>
    {!import.meta.env.DEV && <p className="mt-2 text-sm">{en ? 'Disabled in production until real authentication is added.' : 'معطّل في الإنتاج حتى إضافة مصادقة حقيقية.'}</p>}
    {message && <p role="status" className="mt-3 rounded-md border bg-secondary p-3 text-sm">{message}</p>}
    {draft && <div className="mt-4 space-y-4">
      <p className="text-sm font-semibold text-primary">{en ? 'Unapproved AI draft' : 'مسودة AI غير معتمدة'} · {draft.model}</p>
      {draft.summary.claims.map((c, i) => <div key={i} className="border-b pb-3 text-sm"><p className="whitespace-pre-wrap">{c.statement}</p><details className="mt-2"><summary className="cursor-pointer text-primary">{en ? 'Source evidence' : 'الأدلة الأصلية'} · {draft.grounding[i]?.valid ? (en ? 'Automated checks passed; human review required' : 'اجتازت الفحص الآلي؛ المراجعة البشرية لازمة') : (en ? 'Unsupported — approval blocked' : 'غير مدعومة — الاعتماد محظور')}</summary><ul className="mt-2 space-y-1">{c.evidence.map((e, j) => <li key={j}>{en ? 'Day' : 'اليوم'} {e.day} · {e.field}: {JSON.stringify(e.originalValue)}</li>)}</ul>{!draft.grounding[i]?.valid && <p className="mt-2">{draft.grounding[i]?.issues.join(' · ')}</p>}</details></div>)}
      <p className="text-xs text-muted-foreground">{en ? 'Evidence checks do not prove every sentence is correct. Compare meaning and chronology with original records.' : 'فحص الأدلة لا يضمن صحة كل عبارة؛ طابق المعنى والتسلسل مع السجلات الأصلية.'}</p>
      <label className="block text-sm">{en ? 'Review and edit summary' : 'مراجعة وتعديل الملخص'}<textarea aria-label={en ? 'Review and edit summary' : 'مراجعة وتعديل الملخص'} rows={9} maxLength={6000} value={text} onChange={e => { setText(e.target.value); setReviewed(false); }} className="mt-2 w-full rounded-md border bg-background p-3 text-foreground" /></label>
      <label className="block text-sm">{en ? 'Reviewer name (demo, unverified)' : 'اسم الممرضة المراجِعة (تجريبي، غير موثق)'}<input value={reviewer} maxLength={80} onChange={e => { setReviewer(e.target.value); setReviewed(false); }} className="mt-1 w-full rounded-md border bg-background p-2" /></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />{en ? 'I reviewed the final wording and each source record; this is documentation, not a clinical intervention.' : 'راجعت الصياغة النهائية وكل مصدر؛ هذا ملخص توثيقي وليس تدخلًا تمريضيًا منفذًا.'}</label>
      <div className="flex flex-wrap gap-2"><Button onClick={approve} disabled={blocked || !reviewed || !reviewer.trim() || !text.trim()}><Check />{en ? 'Approve and save summary' : 'اعتماد وحفظ الملخص'}</Button><Button variant="outline" onClick={() => { setDraft(null); setText(''); setReviewed(false); setMessage(en ? 'Draft rejected; nothing saved.' : 'تم رفض المسودة دون حفظ.'); }}><X />{en ? 'Reject draft' : 'رفض المسودة'}</Button></div>
    </div>}
  </section>;
}
