import { z } from 'zod';
import type { DayLog } from './midad-data';
import type { Intervention } from './care-workflow';
export const evidenceFields = ['pain', 'temp', 'medsTaken', 'medsTotal', 'painSite', 'symptoms', 'notes', 'missedReason', 'medTimes'] as const;
export const evidenceSchema = z.object({ day: z.number().int().min(1).max(4), field: z.enum(evidenceFields), originalValue: z.union([z.number(), z.string().max(600), z.array(z.string().max(300)).max(10)]) }).strict();
export const claimSchema = z.object({
  statement: z.string().min(1).max(900),
  evidence: z.array(evidenceSchema).min(1).max(12),
  trend: z.object({ field: z.enum(['pain', 'temp', 'medsTaken']), fromDay: z.number().int(), toDay: z.number().int(), direction: z.enum(['increase', 'decrease', 'unchanged']) }).strict().nullable(),
}).strict();
export const summarySchema = z.object({ claims: z.array(claimSchema).min(1).max(8) }).strict();
export type Evidence = z.infer<typeof evidenceSchema>;
export type SummaryClaim = z.infer<typeof claimSchema>;
export type GeneratedSummary = z.infer<typeof summarySchema>;
export interface SyntheticInput { fixture: 'saleh-synthetic-v1'; logs: DayLog[]; }
export interface GroundingResult { valid: boolean; issues: string[]; humanReviewRequired: true; }
export interface ClinicalDraft { model: 'gemini-3.5-flash-lite'; generatedAt: string; summary: GeneratedSummary; grounding: GroundingResult[]; }
export type SummaryResult = { ok: true; draft: ClinicalDraft } | { ok: false; error: 'PREVIEW_ONLY' | 'KEY_MISSING' | 'RATE_LIMIT' | 'KEY_REJECTED' | 'MODEL_UNAVAILABLE' | 'QUOTA' | 'PROVIDER_UNAVAILABLE' | 'INVALID_OUTPUT' };
export type ReviewedAISummary = Intervention & { aiReview: { source: 'ai_assisted_human_reviewed_summary'; model: string; originalDraft: GeneratedSummary; finalText: string; reviewedAt: string; reviewerLabel: string; identityVerified: false; evidence: Evidence[]; } };
