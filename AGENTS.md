<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Patient records (details, medication plans, discharge answers) live in a single browser-saved store shared by all pages, so every screen reads the same patient list.
- Clinical rules (turning plans, side-effect tiers) live in src/lib/care-engine.ts as pure functions with tests; content is per-patient and gated by nurse approval — keeps rules reviewable.
- Care input rules live in a tested browser-safe helper; side-effect forms receive the triggering medication ID and forbidden-position text preserves whitespace in the existing array format to retain saved-plan compatibility.

- Sign-in is demo-only: credentials live in src/lib/demo-login.ts (tested); swap for real auth later without changing callers.
- Care communication, appointments and interventions share the existing patient store; pure workflow helpers keep state transitions testable without changing the demo persistence model.
- Individual follow-up packages and positioning angles remain editable nurse-approved content; draft templates never activate clinical guidance automatically.
- Care pathways use independent periods and append-only assessment records linked to visits in the existing demo store; this preserves legacy discharge answers without inferred records.
- Readiness and renal monitoring use separate pure, tested helpers; this isolates new monitoring from the existing clinical risk, symptom, vital and turning engines.
