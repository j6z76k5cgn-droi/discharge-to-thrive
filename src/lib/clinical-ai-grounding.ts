import type { DayLog } from './midad-data';
import type { SummaryClaim, GroundingResult, ClinicalDraft, ReviewedAISummary } from './clinical-ai-types';
const normalize = (s: string) => s.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[\u064B-\u065F]/g, '').replace(/[أإآ]/g, 'ا');
const forbidden = /طوارئ|اسعاف|تشخيص|عدوى|التهاب|تسمم|علاج|يوصى|ينبغي|يجب|جرعة.*(?:زد|زيادة|خفض|تغيير)|اوقف|ابدأ دواء|فرز|خطورة|خروج|emergency|triage|diagnos|infection|sepsis|prescrib|recommend|treat|dosage|discharge|should|must|threshold|عتبة/i;
const causal = /بسبب|سببه|نتيجة ل|ادى الى|تسبب|ناجم|caus|due to|resulted|led to/i;
const increase = /ارتفاع|ارتفع|ازداد|زيادة|تصاعد|increase|rose|rising/i;
const decrease = /انخفاض|انخفض|تراجع|تناقص|انحسر|decrease|fell|falling/i;
const stable = /مستقر|ثابت|استقرار|stable|unchanged/i;
/** Conservative evidence checks, not a proof of free-text semantics or clinical truth. */
export function validateClaim(claim: SummaryClaim, logs: DayLog[]): GroundingResult {
  const issues: string[] = [];
  const text = normalize(claim.statement);
  if (forbidden.test(text)) issues.push('CLINICAL_DECISION_OR_ADVICE');
  if (causal.test(text)) issues.push('UNSUPPORTED_CAUSALITY');
  const validEvidence = claim.evidence.filter(e => {
    const log = logs.find(l => l.day === e.day);
    const matches = log && JSON.stringify(log[e.field]) === JSON.stringify(e.originalValue);
    if (!matches) issues.push('EVIDENCE_MISMATCH');
    return matches;
  });
  const numbers = new Set<string>();
  for (const e of validEvidence) {
    numbers.add(String(e.day));
    for (const n of normalize(JSON.stringify(e.originalValue)).match(/\d+(?:\.\d+)?/g) ?? []) numbers.add(String(Number(n)));
  }
  for (const n of text.match(/\d+(?:\.\d+)?/g) ?? []) if (!numbers.has(String(Number(n)))) issues.push('UNSUPPORTED_NUMBER');
  // Exact source quotations are required for documented symptoms/notes/reasons;
  // unrecognized paraphrases remain for mandatory human semantic review.
  const symptomVocabulary = ['غثيان', 'تورم', 'احمرار', 'صداع', 'نزيف', 'قيء', 'ضيق تنفس', 'دوخة', 'اصفرار', 'nausea', 'bleeding', 'headache', 'vomiting'];
  const sources = normalize(validEvidence.map(e => JSON.stringify(e.originalValue)).join(' '));
  for (const word of symptomVocabulary) if (text.includes(word) && !sources.includes(word)) issues.push('UNSUPPORTED_SYMPTOM');
  if (claim.trend) {
    const t = claim.trend;
    const from = logs.find(l => l.day === t.fromDay), to = logs.find(l => l.day === t.toDay);
    if (!from || !to || t.fromDay >= t.toDay) issues.push('INVALID_TREND_RANGE');
    else {
      const delta = to[t.field] - from[t.field];
      const actual = delta > 0 ? 'increase' : delta < 0 ? 'decrease' : 'unchanged';
      if (actual !== t.direction) issues.push('INVALID_DIRECTION');
      if (![t.fromDay, t.toDay].every(day => validEvidence.some(e => e.day === day && e.field === t.field))) issues.push('MISSING_TREND_EVIDENCE');
      if ((t.direction === 'increase' && (decrease.test(text) || stable.test(text))) || (t.direction === 'decrease' && (increase.test(text) || stable.test(text))) || (t.direction === 'unchanged' && (increase.test(text) || decrease.test(text)))) issues.push('TEXT_DIRECTION_CONFLICT');
      const between = logs.filter(l => l.day >= t.fromDay && l.day <= t.toDay);
      if (/متواصل|متتالي|باستمرار|monotonic|continuous/i.test(text) && between.some((l, i) => {
        const prev = between[i - 1];
        if (!prev) return false;
        return t.direction === 'increase' ? l[t.field] <= prev[t.field] : t.direction === 'decrease' ? l[t.field] >= prev[t.field] : l[t.field] !== prev[t.field];
      })) issues.push('NON_MONOTONIC_TREND');
    }
  } else if (increase.test(text) || decrease.test(text) || stable.test(text)) issues.push('MISSING_STRUCTURED_TREND');
  return { valid: issues.length === 0, issues: [...new Set(issues)], humanReviewRequired: true };
}
export function approveAISummary(draft: ClinicalDraft, text: string, reviewer: string, reviewed: boolean, at: string, logs: DayLog[]): ReviewedAISummary | null {
  if (!reviewed || !reviewer.trim() || !text.trim() || draft.summary.claims.some(c => !validateClaim(c, logs).valid)) return null;
  // Edited prose is checked against the union of evidence, never treated as verified AI output.
  if (text !== draft.summary.claims.map(c => c.statement).join('\n\n')) {
    const result = validateClaim({ statement: text, evidence: draft.summary.claims.flatMap(c => c.evidence), trend: null }, logs);
    // Trend phrases in edited multi-claim prose need human review; other violations block approval.
    if (result.issues.some(i => i !== 'MISSING_STRUCTURED_TREND')) return null;
  }
  return { id: `ai-summary-${at}`, at, by: reviewer.trim(), kind: 'ملخص توثيقي بمساعدة AI — تمت مراجعته بشريًا (تجريبي)', text,
    aiReview: { source: 'ai_assisted_human_reviewed_summary', model: draft.model, originalDraft: draft.summary, finalText: text, reviewedAt: at, reviewerLabel: reviewer.trim(), identityVerified: false, evidence: draft.summary.claims.flatMap(c => c.evidence) } };
}
