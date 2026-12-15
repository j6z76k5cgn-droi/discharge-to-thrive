export type Q = { id: string; text: string; safety?: { msg: string; action: string } };
export const domains: { id: string; title: string; weight: number; qs: Q[] }[] = [
  { id: "MEDICAL_STABILITY", title: "🩺 الاستقرار الطبي", weight: 0.25, qs: [
    { id: "STAB_01", text: "هل حالة المريض الطبية مستقرة ومناسبة للخروج؟", safety: { msg: "الحالة الطبية للمريض غير مستقرة بشكل كامل.", action: "إعادة التقييم الطبي السريري ومراجعة العلامات الحيوية قبل إتمام إجراءات الخروج." } },
    { id: "STAB_02", text: "العلامات الحيوية مستقرة خلال آخر 24 ساعة" },
    { id: "STAB_03", text: "الألم تحت السيطرة بالأدوية الفموية" },
  ]},
  { id: "MEDICATION_PLAN", title: "💊 الأدوية والخطة العلاجية", weight: 0.2, qs: [
    { id: "MED_01", text: "هل يعرف المريض/المرافق خطة الأدوية الأساسية ومواعيدها؟", safety: { msg: "المريض أو المرافق لا يعرف خطة الأدوية الأساسية.", action: "تقديم جلسة تثقيف دوائي ومراجعة الوصفة مع الصيدلي السريري/الممرض." } },
    { id: "MED_02", text: "تم صرف الأدوية أو التأكد من توفرها" },
  ]},
  { id: "HEALTH_LITERACY", title: "🧠 الفهم والتثقيف الصحي", weight: 0.15, qs: [
    { id: "LIT_01", text: "تم توضيح علامات الخطر التي تستدعي مراجعة الطوارئ", safety: { msg: "المريض لا يعرف علامات الخطر.", action: "مراجعة علامات الخطر مع المريض والمرافق بطريقة الشرح المرتجع (Teach-back)." } },
    { id: "LIT_02", text: "يستطيع المريض شرح خطة التعافي بكلماته" },
  ]},
  { id: "HOME_CARE_SKILLS", title: "🩹 المهارات والعناية المنزلية", weight: 0.15, qs: [
    { id: "SKL_01", text: "قادر على العناية بالجرح/تغيير الضمادات (إن وجد)" },
    { id: "SKL_02", text: "قادر على استخدام الأجهزة الطبية المنزلية" },
  ]},
  { id: "CONTINUITY_OF_CARE", title: "📅 المتابعة واستمرارية الرعاية", weight: 0.1, qs: [
    { id: "CON_01", text: "تم تأكيد مواعيد المتابعة القادمة" },
    { id: "CON_02", text: "تم تفعيل تطبيق مِداد للمتابعة المنزلية" },
  ]},
  { id: "HOME_ENVIRONMENT", title: "🏠 المرافق والبيئة المنزلية", weight: 0.1, qs: [
    { id: "HOME_01", text: "تتوفر التجهيزات الأساسية في المنزل (سرير طبي/أكسجين)" },
    { id: "HOME_02", text: "المرافق متواجد ومدرَّب على الرعاية" },
  ]},
  { id: "ACCESSIBILITY_NEEDS", title: "♿ الوصول والاحتياجات الخاصة", weight: 0.05, qs: [
    { id: "ACC_01", text: "تم تحديد نمط التفاعل المناسب (صوت/أزرار كبيرة/مرافق)" },
  ]},
];

export type Ans = "YES" | "PARTIAL" | "NO" | "N_A";
const pts = { YES: 100, PARTIAL: 50, NO: 0 } as const;

export function calc(ans: Record<string, Ans>) {
  let total = 0, wSum = 0;
  const concerns: { domain: string; msg: string; action: string }[] = [];
  const perDomain: Record<string, number | null> = {};
  for (const d of domains) {
    const valid = d.qs.filter((q) => ans[q.id] && ans[q.id] !== "N_A");
    for (const q of d.qs) if (q.safety && ans[q.id] === "NO") concerns.push({ domain: d.title, ...q.safety });
    if (!valid.length) { perDomain[d.id] = null; continue; }
    const avg = valid.reduce((a, q) => a + pts[ans[q.id] as keyof typeof pts], 0) / valid.length;
    perDomain[d.id] = Math.round(avg);
    total += avg * d.weight; wSum += d.weight;
  }
  const score = wSum ? Math.round(total / wSum) : 0;
  return { score, concerns, perDomain };
}

