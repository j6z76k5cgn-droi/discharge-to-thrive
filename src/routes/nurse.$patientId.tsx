import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { Shell } from "@/components/Shell";
import { NurseAlerts, SymptomHistory } from "@/components/NurseAlerts";
import { NurseCarePanel } from "@/components/CarePanels";
import { analyze, patients, statusMeta } from "@/lib/midad-data";
import { riskLevelMeta } from "@/lib/risk-engine";
import { usePatients } from "@/lib/patient-store";
import { AppointmentDialog } from "@/components/CareCommunication";
import { NurseActions, RecoveryChart, DailyRecord, InterventionHistory } from "@/components/NurseRecord";
import { CareWorkspace } from "@/components/CareWorkspace";

export const Route = createFileRoute("/nurse/$patientId")({
  loader: ({ params }) => {
    const p = patients.find((x) => x.id === params.patientId);
    if (!p) throw notFound();
    return p;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "مريض"} | سجل المتابعة - مِداد` },
      { name: "description", content: "سجل المتابعة اليومي وتحليلات الذكاء الاصطناعي للمريض." },
      { property: "og:title", content: `${loaderData?.name ?? "مريض"} | مِداد` },
      { property: "og:description", content: "سجل يومي للأدوية والألم والأعراض." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  notFoundComponent: () => <Shell><p>المريض غير موجود.</p></Shell>,
  component: PatientPage,
});

function PatientPage() {
  const p = Route.useLoaderData();
  const a = analyze(p);
  const managed = usePatients().find((x) => x.phone === p.phone || x.name === p.name);
  const [book, setBook] = useState(false);
  return (
    <Shell>
      <Link to="/nurse" className="text-sm text-primary">→ العودة لقائمة المرضى</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-ink">{p.name}</h1>
          <p className="text-sm text-muted-foreground">{p.age} سنة · {p.diagnosis} · خروج {p.dischargeDate}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 font-semibold ${statusMeta[a.status].cls}`}>{statusMeta[a.status].label}</span>
      </div>
      <NurseAlerts name={p.name} />
      <SymptomHistory name={p.name} />
      <NurseCarePanel name={p.name} />
      {managed && <CareWorkspace key={managed.id} patient={managed} />}

      {a.status === "urgent" && (
        <div className="mt-5 rounded-2xl bg-destructive p-5 text-destructive-foreground">
          <p className="font-bold">🚨 تنبيه ذكي عاجل</p>
          <ul className="mt-2 list-inside list-disc text-sm">{a.alerts.filter((x) => x.level === "urgent").map((x) => <li key={x.text}>{x.text}</li>)}</ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`tel:${p.phone}`} className="btn bg-card text-destructive">📞 اتصال مباشر</a>
            <button type="button" onClick={() => setBook(true)} className="btn border border-destructive-foreground">🏥 طلب مراجعة المستشفى</button>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="card-surface p-5">
          <h2 className="mb-2 font-bold text-primary">🤖 تحليلات الذكاء الاصطناعي</h2>
          <div className="mb-3 flex items-center gap-3">
            <span className="font-display text-4xl text-ink">{a.risk.score}</span>
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${riskLevelMeta[a.risk.level].cls}`}>{a.risk.critical ? "تجاوز حرج" : riskLevelMeta[a.risk.level].label}</span>
          </div>
          <ul className="space-y-1 text-sm">{a.insights.map((i) => <li key={i}>• {i}</li>)}</ul>
          {a.alerts.length > 0 && (
            <ul className="mt-3 space-y-1">{a.alerts.map((x) => (
              <li key={x.text} className={`rounded-lg px-3 py-1.5 text-sm ${statusMeta[x.level].cls}`}>{x.text}</li>
            ))}</ul>
          )}
          <p className="mt-3 rounded-lg bg-secondary p-3 text-sm font-semibold text-secondary-foreground">التوصية: {a.recommendation}</p>
        </section>
        <section className="card-surface p-5">
          <RecoveryChart logs={p.logs} />
        </section>
      </div>

      {managed && <NurseActions patient={managed} />}
      {managed && <DailyRecord patient={managed} clinical={p} />}
      {managed && <InterventionHistory patient={managed} />}
      {book && managed && <AppointmentDialog patient={managed} onClose={() => setBook(false)} />}
    </Shell>
  );
}
