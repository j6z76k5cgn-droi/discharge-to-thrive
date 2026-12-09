import { createServerFn } from '@tanstack/react-start';
import { getRequest, setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
/** Public in development only; fixed fixture selection is NOT authorization. */
export const generateClinicalSummary = createServerFn({ method: 'POST' })
  .inputValidator((input: unknown) => z.object({ fixture: z.literal('saleh-synthetic-v1') }).strict().parse(input))
  .handler(async () => {
    setResponseHeader('Cache-Control', 'no-store');
    const request = getRequest() as Request & { runtime?: { cloudflare?: { env?: Record<string, unknown> } } };
    // Nitro's _module-handler augments the request with runtime.cloudflare.env.
    // Prefer actual Worker bindings: no assumption about compatibility flags/process.env population.
    const binding = request.runtime?.cloudflare?.env?.['GEMINI_API_KEY'];
    const key = typeof binding === 'string' ? binding : import.meta.env.DEV ? process.env['GEMINI_API_KEY'] : undefined;
    const { generateSalehSummary } = await import('./clinical-ai.server');
    return generateSalehSummary(key, import.meta.env.DEV);
  });
