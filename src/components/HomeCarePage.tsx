import { Link } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { evaluatePatientStatus } from "@/lib/risk-engine";
import { Shell } from "@/components/Shell";
import { newId, patientStore, usePatients, type ManagedPatient } from "@/lib/patient-store";
import { useRole } from "@/lib/role-store";
import { classifyBP, classifyGlucose, glucoseContexts, vLevelMeta, type VResult } from "@/lib/vitals-engine";
import { classifySymptoms, tierMeta } from "@/lib/symptoms-engine";
import { CaregiverTurning, SideEffectForm } from "@/components/CarePanels";
import { shouldShowSideEffectForm } from "@/lib/care-inputs";
import { MessageComposer, ReviewerUpdates } from "@/components/CareCommunication";
import { FollowUpPackage } from "@/components/FollowUpPackage";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLang } from "@/lib/lang-store";
import { CareNavigator } from "@/components/CareNavigator";
import { effectiveMeasures } from "@/lib/pathways";
import { ReviewerCarePlans } from "@/components/ReviewerCarePlans";

export type HomeTab = "today" | "health" | "help";

const ADVANCE = 30;
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h! * 60 + m!; };
const speak = (txt: string) => {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(txt); u.lang = "ar-SA"; window.speechSynthesis.speak(u);
};
const symIcons: Record<string, string> = { "حرارة": "🌡️", "غثيان": "🤢", "ضيق التنفس": "😮‍💨", "تورم الجرح": "🩹", "دوخة": "😵‍💫", "زرقة الشفاه/الأطراف": "💙", "ألم صدر حاد": "💔" };
type Mode = "BIG_BUTTONS" | "VISUAL_SYMBOLS" | "CAREGIVER" | "READ";
const modes: { v: Mode; l: string }[] = [
  { v: "READ", l: "🔊 اقرأ لي" }, { v: "BIG_BUTTONS", l: "👆 أزرار كبيرة" }, { v: "VISUAL_SYMBOLS", l: "🖼️ رموز بصرية" }, { v: "CAREGIVER", l: "👨‍👩‍👧 وضع المرافق" },
];
type Dose = { status: "TAKEN"; at: string } | { status: "MISSED"; reason: string; severe?: string };

const symptomsList = ["حرارة", "غثيان", "ضيق التنفس", "تورم الجرح", "دوخة", "زرقة الشفاه/الأطراف", "ألم صدر حاد", "انخفاض أكسجين الدم"];
const sites = ["الرأس", "الصدر", "البطن", "موضع الجرح", "الظهر", "الأطراف"];

export function HomeCarePage({ tab }: { tab: HomeTab }) {
  const list = usePatients();
  const role = useRole();
  const [pid, setPid] = useState("");
  useEffect(() => { const v = localStorage.getItem("midad.patientId"); if (v) setPid(v); }, []);
  const patient = list.find((x) => x.id === pid) ?? list[0];
  const readOnly = role === "nurse";
  return (
    <Shell>
      <h1 className="font-display text-3xl text-ink">{readOnly ? "المتابعة المنزلية — بيانات المُراجع" : "مهامي اليومية"}</h1>
      {readOnly && (
        <div className="card-surface mt-3 flex flex-wrap items-center gap-2 p-3">
          <span className="text-sm font-semibold">عرض بيانات:</span>
          <select value={patient?.id ?? ""} onChange={(e) => setPid(e.target.value)} className="rounded-lg border bg-background p-2 text-sm">
            {list.map((x) => <option key={x.id} value={x.id}>{x.name} — {x.mrn}</option>)}
          </select>
          {patient && <span className="text-xs text-muted-foreground">{patient.ward} · غرفة {patient.room}{patient.home?.updatedAt ? ` · آخر تحديث ${new Date(patient.home.updatedAt).toLocaleString("ar-SA")}` : ""}</span>}
        </div>
      )}
      {!readOnly && patient && <RecoveryWelcome name={patient.name} meds={patient.meds.length} turning={!!patient.turning?.approved} />}
      {readOnly && <p className="mt-2 rounded-lg bg-secondary p-2 text-sm text-secondary-foreground">👁️ عرض للقراءة فقط — هذه البيانات أدخلها المُراجع بنفسه.</p>}
      {patient && <ReviewerUpdates patient={patient} readOnly={readOnly} />}
      <PatientTabs />
      {patient && tab === "today" && <ReviewerCarePlans patient={patient} readOnly={readOnly} />}
      {patient && <Body key={patient.id} patient={patient} readOnly={readOnly} tab={tab} />}
    </Shell>
  );
}

type Advice = ReturnType<typeof classifySymptoms>;
function AdviceCard({ a }: { a: Advice }) {
  const m = tierMeta[a.tier];
  return (
    <div className={`mt-3 rounded-2xl p-4 ${m.cls}`} role="alert">
      <p className="text-lg font-bold">{m.icon} {m.label}</p>
      {a.tier === "EMERGENCY" && (
        <a href="tel:997" className="btn mt-3 block w-full bg-card py-4 text-center text-lg font-bold text-destructive">📞 اتصل بالإسعاف 997</a>
      )}
      {a.tier === "EMERGENCY" && <p className="mt-1 text-xs">الضغط على الزر يفتح الاتصال من جهازك — لا يتم الاتصال تلقائيًا.</p>}
      {a.tier !== "HOME" && <p className="mt-2 text-sm font-semibold">تم إرسال تنبيه للكادر التمُراجعي المسؤول.</p>}
      <div className="mt-3 space-y-3">
        {a.items.map((i) => (
          <div key={i.name} className="rounded-xl bg-card p-3 text-sm text-foreground">
            <p className="font-bold">{i.name}</p>
            <p className="mt-1 font-semibold">ماذا أفعل الآن:</p><ul className="list-inside list-disc">{i.now.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="mt-1 font-semibold">ما يجب تجنبه:</p><ul className="list-inside list-disc">{i.avoid.map((x) => <li key={x}>{x}</li>)}</ul>
            <p className="mt-1"><b>متى أتواصل:</b> {i.when}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs opacity-90">هذه إرشادات عامة وليست تشخيصًا، ولا تغيّر أدويتك دون طبيبك.</p>
    </div>
  );
}

const ReadCtx = createContext(false);
function Say({ t }: { t: string }) {
  if (!useContext(ReadCtx)) return null;
  return <button type="button" onClick={() => speak(t)} aria-label="اقرأ لي" className="btn mr-2 bg-secondary px-2 py-0.5 text-sm text-secondary-foreground">🔊</button>;
}

function Body({ patient, readOnly, tab }: { patient: ManagedPatient; readOnly: boolean; tab: HomeTab }) {
  const h = patient.home;
  const meds = patient.meds.map((m) => ({ id: m.id, rx: `${patient.id}-${m.id}`, n: m.name, d: m.route, times: m.times, win: m.windowMin, grace: m.missedAfterMin }));
  const [doses, setDoses] = useState<Record<string, Dose>>(h?.doses ?? {});
  const [now, setNow] = useState<number | null>(null);
  const [opts, setOpts] = useState<Record<Mode, boolean>>({ BIG_BUTTONS: false, VISUAL_SYMBOLS: false, CAREGIVER: false, READ: false });
  const [cgId, setCgId] = useState("CG-8821");
  const pk = (k: string) => `midad.opt.${k}.${patient.id}`;
  const measures = effectiveMeasures(patient);
  const gOn = measures.glucose;
  const bOn = measures.bp;
  const readAloud = opts.READ;
  useEffect(() => {
    const o = { BIG_BUTTONS: false, VISUAL_SYMBOLS: false, CAREGIVER: false, READ: false } as Record<Mode, boolean>;
    (Object.keys(o) as Mode[]).forEach((k) => { o[k] = localStorage.getItem(pk(k)) === "1"; });
    setOpts(o);
  }, [patient.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (k: Mode, v: boolean) => { setOpts((o) => ({ ...o, [k]: v })); localStorage.setItem(pk(k), v ? "1" : "0"); };
  useEffect(() => { const f = () => { const d = new Date(); setNow(d.getHours() * 60 + d.getMinutes()); }; f(); const t = setInterval(f, 30000); return () => clearInterval(t); }, []);
  const [painBySite, setPainBySite] = useState<Record<string, number>>(h?.painBySite ?? {});
  const [sitesSel, setSitesSel] = useState<string[]>(h?.sitesSel ?? []);
  const [sym, setSym] = useState<string[]>(h?.sym ?? []);
  const [customSyms, setCustomSyms] = useState<{ name: string; loc?: string | undefined; sev?: string | undefined }[]>(h?.customSyms ?? []);
  const [symDraft, setSymDraft] = useState("");
  const [symLoc, setSymLoc] = useState("");
  const [symSev, setSymSev] = useState("");
  const [notes, setNotes] = useState<{ t: string; time: string }[]>(h?.notes ?? []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (readOnly) return;
    patientStore.setHome(patient.id, { doses, painBySite, sitesSel, sym, customSyms, notes, updatedAt: new Date().toISOString() });
  }, [doses, painBySite, sitesSel, sym, customSyms, notes]); // eslint-disable-line react-hooks/exhaustive-deps
  const [gCtx, setGCtx] = useState<string>(glucoseContexts[0]);
  const [gVal, setGVal] = useState("");
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [vRes, setVRes] = useState<VResult[]>([]);
  const saveVitals = () => {
    const out: VResult[] = [];
    const by = opts.CAREGIVER ? `المرافق ${cgId}` : "المُراجع";
    const at = new Date().toISOString();
    const g = Number(gVal), s1 = Number(sys), d1 = Number(dia);
    if (gVal && g > 0) { const r = classifyGlucose(gCtx, g); out.push(r); patientStore.addVital(patient.id, { id: newId(), at, kind: "glucose", context: gCtx, glucose: g, level: r.level, label: r.label, by }); }
    if (sys && dia && s1 > 0 && d1 > 0) { const r = classifyBP(s1, d1); out.push(r); patientStore.addVital(patient.id, { id: newId(), at, kind: "bp", sys: s1, dia: d1, level: r.level, label: r.label, by }); }
    if (!out.length) { alert("أدخل قراءة السكر أو الرقمين الأعلى والأسفل للضغط"); return; }
    setVRes(out); setGVal(""); setSys(""); setDia("");
  };
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);

  const startVoice = async () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { alert("متصفحك لا يدعم التسجيل الصوتي. جرّب متصفح Google Chrome أو اكتب ما تشعر به."); return; }
    try { const s = await navigator.mediaDevices?.getUserMedia({ audio: true }); s?.getTracks().forEach((t) => t.stop()); }
    catch { alert("يرجى السماح باستخدام الميكروفون من إعدادات المتصفح."); return; }
    const r = new SR(); r.lang = "ar-SA"; r.interimResults = false; r.continuous = true;
    r.onresult = (e: any) => {
      let txt = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) txt += e.results[i][0].transcript;
      if (txt) setDraft((d) => (d ? d + " " : "") + txt.trim());
    };
    r.onerror = (e: any) => {
      setListening(false);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") alert("يرجى السماح باستخدام الميكروفون. إذا كنت داخل نافذة المعاينة افتح التطبيق في صفحة مستقلة.");
      else if (e.error === "no-speech") alert("لم يُسمع صوت، حاول مرة أخرى.");
      else if (e.error === "network") alert("التسجيل الصوتي يحتاج اتصال إنترنت.");
    };
    r.onend = () => setListening(false);
    recRef.current = r;
    try { r.start(); setListening(true); } catch { setListening(false); }
  };
  const addNote = () => {
    if (!draft.trim()) return;
    setNotes([...notes, { t: draft.trim() + enteredBy, time: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }) }]);
    setDraft("");
  };
  const addSym = () => {
    const name = symDraft.trim();
    if (!name) return;
    if (symptomsList.includes(name) || customSyms.some((s) => s.name === name)) { setSymDraft(""); return; }
    setCustomSyms([...customSyms, { name, loc: symLoc || undefined, sev: symSev || undefined }]);
    setSym((prev) => (prev.includes(name) ? prev : [...prev, name]));
    setSymDraft(""); setSymLoc(""); setSymSev("");
  };
  const enteredBy = opts.CAREGIVER ? ` · بواسطة المرافق ${cgId}` : "";
  const due = meds.flatMap((m) => m.times.map((t) => ({ k: `${m.rx}-${t}`, t, grace: m.grace }))).filter((x) => now != null && toMin(x.t) <= now);
  const taken = due.filter((x) => doses[x.k]?.status === "TAKEN").length;
  const missedAuto = due.filter((x) => !doses[x.k] && now! - toMin(x.t) > x.grace);
  const adherencePct = due.length ? Math.round((taken / due.length) * 100) : 100;
  const severe = Object.values(doses).find((d) => d.status === "MISSED" && d.severe) as { severe?: string } | undefined;
  const risk = evaluatePatientStatus({
    symptoms: sym.map((n) => { const c = customSyms.find((x) => x.name === n); return { name: n, severity: c?.sev ? Number(c.sev) : undefined }; }),
    adherencePct,
    pain: Math.max(0, ...Object.entries(painBySite).filter(([k]) => sitesSel.includes(k)).map(([, v]) => v)),
    severeSideEffect: severe?.severe,
  });
  const painColor = (n: number) => (n <= 3 ? "bg-success text-success-foreground" : n <= 6 ? "bg-warning text-warning-foreground" : "bg-destructive text-destructive-foreground");
  const [advice, setAdvice] = useState<Advice | null>(null);
  const confirmSym = () => {
    const c = classifySymptoms(sym.map((n) => { const x = customSyms.find((y) => y.name === n); return { name: n, sev: x?.sev ? Number(x.sev) : undefined }; }), risk.score);
    setAdvice(c); // show advice immediately — never wait on saving
    patientStore.addSymptomReport({ id: newId(), patientId: patient.id, at: new Date().toISOString(), symptoms: [...sym], tier: c.tier, critical: c.critical, score: risk.score,
      advice: c.items.map((i) => ({ name: i.name, now: i.now, avoid: i.avoid, when: i.when })) });
  };

  return (
    <ReadCtx.Provider value={readAloud}>
    <fieldset disabled={readOnly} className="min-w-0">
      <div className={opts.BIG_BUTTONS ? "text-lg [&_.btn]:min-h-16 [&_.btn]:min-w-16 [&_.btn]:text-lg" : ""}>
      {tab === "today" && <section className="card-surface mt-4 p-4">
        <p className="mb-2 text-sm font-semibold">خيارات التيسير (يمكن اختيار أكثر من خيار)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {modes.map((m) => (
            <label key={m.v} className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background p-3 text-sm font-semibold">
              <input type="checkbox" checked={opts[m.v]} onChange={(e) => toggle(m.v, e.target.checked)} className="h-5 w-5 accent-primary" />
              {m.l}
            </label>
          ))}
        </div>
        {opts.CAREGIVER && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-secondary p-2 text-sm text-secondary-foreground">
            رمز المرافق:
            <input value={cgId} onChange={(e) => setCgId(e.target.value)} className="w-28 rounded border bg-background p-1 text-foreground" />
            <span className="text-xs">كل إدخال يُسجَّل باسم المرافق (entered_by: CAREGIVER) لمراجعة التمُراجع.</span>
          </div>
        )}
      </section>}

      {tab === "help" && <><ContactCard patient={patient} /><CareNavigator patient={patient} readOnly={readOnly} /></>}
      {tab === "today" && <div className="mt-6 grid gap-4 md:grid-cols-2">
        <CaregiverTurning patient={patient} readOnly={readOnly} />
      </div>}
      {tab === "health" && <FollowUpPackage patient={patient} />}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {tab === "today" && <section className="card-surface p-5 md:col-span-2">
          <h2 className="mb-1 font-bold text-primary">💊 دليل العلاج وتتبع الجرعات<Say t={`دليل العلاج. أدويتك: ${meds.map((m) => `${m.n} في الأوقات ${m.times.join(" و ")}`).join("، ")}. اضغط أخذت الدواء بعد كل جرعة.`} /></h2>
          <p className="mb-3 text-xs text-muted-foreground">التعليمات منقولة حرفيًا من وصفة الطبيب المعتمدة — لا يتم توليدها أو تعديلها آليًا.</p>
          {missedAuto.length > 0 && (
            <p className="mb-3 rounded-lg bg-warning p-2 text-sm text-warning-foreground">⏰ {missedAuto.length} جرعة تجاوزت فترة السماح (60 دقيقة) — تم إشعار الممرض المتابع.</p>
          )}
          <div className="grid gap-3 lg:grid-cols-3">
            {meds.map((m) => {
              const next = m.times.find((t) => now != null && toMin(t) > now && !doses[`${m.rx}-${t}`]);
              const left = next && now != null ? toMin(next) - now : null;
              const text = `${m.n}، ${m.d}، الأوقات ${m.times.join(" و ")}`;
              return (
                <div key={m.rx} className="rounded-xl border bg-background p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="font-bold" dir="ltr">{m.n}</p><p className="text-xs text-muted-foreground">{m.d}</p></div>
                    {readAloud && <button onClick={() => speak(text)} aria-label="استماع" className="btn bg-secondary px-2 py-1 text-secondary-foreground">🔊</button>}
                  </div>
                  <p className="mt-2 text-sm">{m.times.length} جرعات يومياً · نافذة ±{m.win}د · فائتة بعد {m.grace}د</p>
                  {next && <p className={`mt-2 rounded-lg p-2 text-xs ${left! <= ADVANCE ? "bg-warning text-warning-foreground" : "bg-muted"}`}>الجرعة القادمة {next} · بعد {Math.floor(left! / 60)}س {left! % 60}د{left! <= ADVANCE ? " — 🔔 تنبيه مسبق" : ""}</p>}
                  <div className="mt-3 space-y-2">
                    {m.times.map((t) => {
                      const k = `${m.rx}-${t}`, d = doses[k];
                      const late = now != null && !d ? now - toMin(t) : -1;
                      const st = d ? d.status : late > m.grace ? "MISSED" : late > m.win ? "DELAYED" : "SCHEDULED";
                      return (
                        <div key={t} className="rounded-lg border p-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span dir="ltr" className="font-semibold">{t}</span>
                            {d?.status === "TAKEN" ? <span className="text-xs font-semibold text-success">✓ أُعطيت {d.at}</span>
                              : d?.status === "MISSED" ? <span className="text-xs text-destructive">لم تؤخذ: {d.reason}{d.severe ? " (حادة)" : ""}</span>
                              : <span className={`text-xs ${st === "MISSED" ? "text-destructive" : st === "DELAYED" ? "text-warning" : "text-muted-foreground"}`}>{st === "MISSED" ? "فائتة" : st === "DELAYED" ? "متأخرة" : "معلقة"}</span>}
                          </div>
                          {!d && (
                            <div className="mt-2 flex gap-2">
                              <button onClick={() => setDoses({ ...doses, [k]: { status: "TAKEN", at: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }) + enteredBy } })}
                                className="btn flex-1 bg-success px-2 py-1 text-xs text-success-foreground">أخذت الدواء 🟢</button>
                              <select value="" onChange={(e) => e.target.value && setDoses({ ...doses, [k]: { status: "MISSED", reason: e.target.value } })}
                                className="flex-1 rounded-lg border bg-background p-1 text-xs">
                                <option value="">لم آخذه…</option>
                                <option>نسيت</option><option>ما قدرت آخذ الدواء (صعوبة بلع/غثيان)</option>
                                <option>ظهرت أعراض جانبية</option><option>ما توفر الدواء</option><option>سبب آخر</option>
                              </select>
                            </div>
                          )}
                          {shouldShowSideEffectForm(d, readOnly) && (
                            <SideEffectForm patient={patient} readOnly={readOnly} medId={m.id}
                              onReported={(report) => setDoses((prev) => {
                                const dose = prev[k];
                                if (dose?.status !== "MISSED") return prev;
                                const { severe: _s, ...rest } = dose; return { ...prev, [k]: report.severity === "شديد" ? { ...rest, severe: `${m.n} ${t}` } : rest };
                              })} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>}

        {tab === "health" && (gOn || bOn || readOnly) && <section className="card-surface p-5 md:col-span-2">
          <h2 className="mb-3 font-bold text-primary">🩸 قياساتي<Say t="قياساتي. أدخل القراءة ثم اضغط حفظ وإرسال." /></h2>
          {patient.measures?.note && <p className="mb-3 rounded-lg bg-secondary p-2 text-sm text-secondary-foreground">تعليمات الممرض: {patient.measures.note}</p>}
          <div className={`grid gap-4 ${(gOn || readOnly) && (bOn || readOnly) ? "md:grid-cols-2" : ""}`}>
            {(gOn || readOnly) && <div className="rounded-xl border bg-background p-4">
              <p className="mb-2 font-semibold">سكر الدم (mg/dL)<Say t="سكر الدم. اختر حالتك: صائم، أو بعد الأكل بساعتين، أو قبل النوم، أو عشوائي، ثم اكتب الرقم الظاهر في جهاز السكر." /></p>
              <div className="flex flex-wrap gap-2">
                {glucoseContexts.map((c) => (
                  <button type="button" key={c} onClick={() => setGCtx(c)} className={`btn px-3 py-1 text-sm ${gCtx === c ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{c}</button>
                ))}
              </div>
              <input inputMode="numeric" type="number" value={gVal} onChange={(e) => setGVal(e.target.value)} placeholder="مثال: 110"
                className="mt-3 w-full rounded-lg border bg-background p-3 text-center text-2xl font-bold" />
            </div>}
            {(bOn || readOnly) && <div className="rounded-xl border bg-background p-4">
              <p className="mb-2 font-semibold">ضغط الدم (mmHg)<Say t="ضغط الدم. في الجهاز رقمان: الرقم الأعلى أو الأكبر هو الانقباضي، والرقم الأسفل أو الأصغر هو الانبساطي. مثال: مئة وعشرون على ثمانين." /></p>
              <p className="mb-2 text-xs text-muted-foreground">في جهاز الضغط رقمان: الأعلى (الأكبر) والأسفل (الأصغر). مثال: <b dir="ltr">120 / 80</b></p>
              <div className="flex items-end gap-2">
                <label className="flex-1 text-xs">الرقم الأعلى (الانقباضي Systolic)
                  <input inputMode="numeric" type="number" value={sys} onChange={(e) => setSys(e.target.value)} placeholder="120" className="mt-1 w-full rounded-lg border bg-background p-3 text-center text-2xl font-bold" /></label>
                <span className="pb-3 text-2xl">/</span>
                <label className="flex-1 text-xs">الرقم الأسفل (الانبساطي Diastolic)
                  <input inputMode="numeric" type="number" value={dia} onChange={(e) => setDia(e.target.value)} placeholder="80" className="mt-1 w-full rounded-lg border bg-background p-3 text-center text-2xl font-bold" /></label>
              </div>
            </div>}
          </div>
          <button type="button" onClick={saveVitals} className="btn mt-3 w-full bg-primary py-3 text-primary-foreground">💾 حفظ وإرسال</button>
          {vRes.map((r) => (
            <div key={r.label} className={`mt-3 rounded-xl p-4 ${vLevelMeta[r.level].cls}`}>
              <p className="font-bold">{r.title} — {r.label}</p>
              <ul className="mt-1 list-inside list-disc text-sm">{r.advice.map((x) => <li key={x}>{x}</li>)}</ul>
              {r.level !== "normal" && patient.plan && <p className="mt-2 rounded-lg bg-card p-2 text-sm text-foreground">📌 يرجى اتباع تعليمات طبيبك: {patient.plan}</p>}
              {r.level !== "normal" && <p className="mt-2 text-xs">تم إشعار الكادر التمُراجعي المسؤول وفق بروتوكول المنشأة.</p>}
            </div>
          ))}
          {(patient.vitals?.length ?? 0) > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
              {[...patient.vitals!].reverse().slice(0, 5).map((v) => <li key={v.id}>{new Date(v.at).toLocaleString("ar-SA")} — {v.label} · {vLevelMeta[v.level].label}</li>)}
            </ul>
          )}
        </section>}

        {tab === "health" && <section className="card-surface p-5">
          <h2 className="mb-3 font-bold text-primary">📊 مستوى الألم<Say t="مستوى الألم. اختر مكان الألم، ويمكنك اختيار أكثر من مكان، ثم قيّم كل مكان من صفر لا ألم إلى عشرة ألم شديد." /></h2>
          <p className="mb-2 text-sm font-semibold">مكان الألم <span className="text-xs font-normal text-muted-foreground">(يمكن اختيار أكثر من مكان)</span></p>
          <div className="flex flex-wrap gap-2">
            {sites.map((s) => {
              const on = sitesSel.includes(s);
              return (
                <button key={s} onClick={() => setSitesSel(on ? sitesSel.filter((x) => x !== s) : [...sitesSel, s])}
                  className={`btn px-3 py-1 text-sm ${on ? "bg-ink text-primary-foreground" : "bg-muted"}`}>{s}</button>
              );
            })}
          </div>
          <div className="mt-4 space-y-3">
            {sitesSel.map((s) => (
              <div key={s} className="rounded-xl border bg-background p-3">
                <p className="mb-2 text-sm font-semibold">{s}</p>
                <div className="grid grid-cols-11 gap-1">
                  {Array.from({ length: 11 }, (_, n) => (
                    <button key={n} onClick={() => setPainBySite({ ...painBySite, [s]: n })}
                      className={`aspect-square rounded-lg text-sm font-bold ${(painBySite[s] ?? -1) === n ? painColor(n) + " scale-110" : "bg-muted"}`}>{n}</button>
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span>لا ألم</span><span>ألم شديد</span></div>
              </div>
            ))}
          </div>
          {sitesSel.length === 0 && <p className="mt-3 text-xs text-muted-foreground">اختر مكان الألم أولاً، ثم قيّم كل مكان على حدة.</p>}
        </section>}

        {tab === "health" && <section className="card-surface p-5">
          <h2 className="mb-3 font-bold text-primary">🩺 الأعراض اليومية<Say t={`الأعراض اليومية. هل تعاني اليوم من أي مما يلي: ${symptomsList.join("، ")}. ويمكنك إضافة عرض آخر غير مذكور.`} /></h2>
          <p className="mb-2 text-sm text-muted-foreground">هل تعاني اليوم من أي مما يلي؟</p>
          <div className="flex flex-wrap gap-2">
            {[...symptomsList, ...customSyms.map((c) => c.name)].map((s) => {
              const on = sym.includes(s);
              const extra = customSyms.find((c) => c.name === s);
              return (
                <span key={s} className="inline-flex items-center">
                  <button onClick={() => setSym(on ? sym.filter((x) => x !== s) : [...sym, s])}
                    className={`btn px-3 py-1.5 text-sm ${on ? "bg-destructive text-destructive-foreground" : "bg-muted"}`}>
                    {opts.VISUAL_SYMBOLS && <span className="ml-1 text-2xl">{symIcons[s] ?? "❓"}</span>}
                    {s}
                    {extra && (extra.loc || extra.sev) && (
                      <span className="mr-1 text-xs opacity-80">
                        [{[extra.loc, extra.sev && `${extra.sev}/10`].filter(Boolean).join(" · ")}]
                      </span>
                    )}
                  </button>
                  {extra && (
                    <button onClick={() => { setCustomSyms(customSyms.filter((c) => c.name !== s)); setSym(sym.filter((x) => x !== s)); }}
                      aria-label={`حذف ${s}`} className="mr-1 text-xs text-muted-foreground hover:text-destructive">✕</button>
                  )}
                </span>
              );
            })}
          </div>
          <div className="mt-4 rounded-lg border bg-background p-3">
            <p className="mb-2 text-sm font-semibold">إضافة عرض آخر غير المذكور</p>
            <input value={symDraft} onChange={(e) => setSymDraft(e.target.value)}
              placeholder="اكتب العرض، مثل: ألم عند التنفس"
              className="w-full rounded-lg border bg-background p-2 text-sm" />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <select value={symLoc} onChange={(e) => setSymLoc(e.target.value)} className="rounded-lg border bg-background p-1.5 text-xs">
                <option value="">مكان الألم (اختياري)</option>
                {sites.map((s) => <option key={s}>{s}</option>)}
                <option value="أخرى">أخرى</option>
              </select>
              <select value={symSev} onChange={(e) => setSymSev(e.target.value)} className="rounded-lg border bg-background p-1.5 text-xs">
                <option value="">شدة الألم من 10 (اختياري)</option>
                {Array.from({ length: 11 }, (_, n) => <option key={n} value={String(n)}>{n} / 10</option>)}
              </select>
            </div>
            <button onClick={addSym} className="btn mt-2 w-full bg-primary px-3 py-1.5 text-sm text-primary-foreground">+ إضافة العرض</button>
          </div>
          {sym.length > 0 && !readOnly && (
            <button onClick={confirmSym} className="btn mt-3 w-full bg-primary py-3 text-primary-foreground">✅ تأكيد الأعراض وعرض النصيحة</button>
          )}
          {advice && <AdviceCard a={advice} />}
          {readOnly && (patient.symptomReports?.length ?? 0) > 0 && <p className="mt-3 text-xs text-muted-foreground">آخر تقرير أعراض: {tierMeta[patient.symptomReports!.at(-1)!.tier].label}</p>}
        </section>}

        {tab === "help" && <section className="card-surface p-5 md:col-span-2">
          <h2 className="mb-3 font-bold text-primary">🎙️ المساعد الصوتي / النصي<Say t="المساعد. اكتب أو سجّل بصوتك ما تشعر به ثم اضغط إضافة." /></h2>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} placeholder="اكتب أو سجّل ما تشعر به..."
            className="w-full rounded-lg border bg-background p-2 text-sm" />
          <div className="mt-2 flex gap-2">
            <button onClick={() => (listening ? recRef.current?.stop() : startVoice())}
              className={`btn flex-1 ${listening ? "bg-destructive text-destructive-foreground animate-pulse" : "bg-secondary text-secondary-foreground"}`}>
              {listening ? "إيقاف التسجيل" : "🎤 تسجيل صوتي"}
            </button>
            <button onClick={addNote} className="btn flex-1 bg-primary text-primary-foreground">إضافة</button>
          </div>
          <ul className="mt-3 space-y-2">
            {notes.map((n, i) => (
              <li key={i} className="flex items-start justify-between gap-2 rounded-lg bg-muted p-2 text-sm">
                <span><span className="text-xs text-muted-foreground">{n.time} — </span>{n.t}</span>
                <span className="flex gap-2 text-xs">
                  <button onClick={() => { setDraft(n.t); setNotes(notes.filter((_, j) => j !== i)); }} className="text-primary">تعديل</button>
                  <button onClick={() => setNotes(notes.filter((_, j) => j !== i))} className="text-destructive">حذف</button>
                </span>
              </li>
            ))}
          </ul>
        </section>}
      </div>
      </div>
    </fieldset>
    </ReadCtx.Provider>
  );
}

function RecoveryWelcome({ name, meds, turning }: { name: string; meds: number; turning: boolean }) {
  const steps = ["الخروج من المستشفى", "الأيام الأولى في المنزل", "استقرار الحالة", "التعافي"];
  const cur = 1;
  return (
    <section className="bg-ink-gradient mt-3 rounded-2xl p-5 text-primary-foreground">
      <p className="text-sm opacity-90">أهلًا {name.split(" ")[0]} 🌿</p>
      <p className="font-display mt-1 text-2xl">كل خطوة اليوم تقرّبك من التعافي</p>
      <p className="mt-1 text-sm opacity-90">مهام اليوم: {meds} أدوية{turning ? " · جدول التقليب" : ""} · تسجيل الألم والأعراض</p>
      <ol className="mt-4 grid grid-cols-4 gap-1 text-center text-xs">
        {steps.map((s, i) => (
          <li key={s}>
            <span className={`mx-auto mb-1 block h-2 rounded-full ${i <= cur ? "bg-primary-foreground" : "bg-primary-foreground/30"}`} />
            <span className={i === cur ? "font-bold" : "opacity-80"}>{s}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs opacity-80">مراحل الرحلة توضيحية؛ يحدد الفريق الصحي تقدّمك الفعلي. للحالات الطارئة اتصل 997.</p>
    </section>
  );
}


const TABS = [
  { to: "/home-care", icon: "📋", l: "خطة اليوم" },
  { to: "/home-care/health", icon: "🩺", l: "صحتي" },
  { to: "/home-care/help", icon: "💬", l: "المساعدة والتواصل" },
] as const;
function PatientTabs() {
  return (
    <nav aria-label="أقسام المتابعة" className="card-surface sticky top-16 z-10 mt-4 grid grid-cols-3 gap-1 p-1 text-center text-sm">
      {TABS.map((t) => (
        <Link key={t.to} to={t.to} activeOptions={{ exact: true }} className="rounded-xl px-2 py-2 text-muted-foreground hover:bg-secondary"
          activeProps={{ className: "rounded-xl px-2 py-2 bg-primary text-primary-foreground font-semibold" }}>
          <span className="block text-lg">{t.icon}</span>{t.l}
        </Link>
      ))}
    </nav>
  );
}

export const ON_CALL_NURSE = { name: "سلمى القحطاني", phone: "937" }; // بيانات تجريبية — تُستبدل برقم المنشأة الفعلي
export function ContactDialog({ onClose, patient }: { onClose: () => void; patient: ManagedPatient }) {
  const en = useLang() === "en";
  const [message, setMessage] = useState(false);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent dir={en ? "ltr" : "rtl"} className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto text-center">
    <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent text-3xl">📞</span>
    <DialogTitle>{en ? "Direct contact with your care team" : "التواصل المباشر مع فريق الرعاية"}</DialogTitle>
    <DialogDescription>{en ? "On-call nurse (Salma Al-Qahtani)" : `الممرضة المناوبة (${ON_CALL_NURSE.name})`}</DialogDescription>
    <div className="grid gap-2"><Button asChild><a href={`tel:${ON_CALL_NURSE.phone}`}>{en ? "Direct voice call" : "اتصال صوتي مباشر"}</a></Button><Button variant="outline" onClick={() => setMessage(!message)}>💬 {en ? "Send a message to the nurse" : "إرسال رسالة للممرضة"}</Button></div>
    {message && <MessageComposer patient={patient} />}
    <Button variant="secondary" onClick={onClose}>{en ? "Close" : "إغلاق"}</Button>
    <p className="text-xs text-muted-foreground">{en ? "For emergencies, call 997 directly. Contact number 937 is a demo service contact, not a hospital nurse line." : "للطوارئ اتصل 997 مباشرة. الرقم 937 للتواصل الخدمي التجريبي، وليس خط ممرضة المستشفى."}</p>
  </DialogContent></Dialog>;
}
function ContactCard({ patient }: { patient: ManagedPatient }) {
  const [open, setOpen] = useState(false);
  const en = useLang() === "en";
  return <section className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y py-5">
    <div><h2 className="font-bold text-primary">{en ? "On-call nurse" : "الممرضة المناوبة"}</h2><p className="text-sm text-muted-foreground">{en ? "Salma Al-Qahtani" : ON_CALL_NURSE.name}</p></div>
    <Button onClick={() => setOpen(true)}>💬 {en ? "Contact now" : "تواصل الآن"}</Button>
    {open && <ContactDialog patient={patient} onClose={() => setOpen(false)} />}
  </section>;
}
