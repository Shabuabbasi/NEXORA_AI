# NEXORA AI Project Instructions

- **Project:** NEXORA AI – Website Intelligence & Growth Studio; technical assessment for Rabeeb Codes Technologies. Deadline: 12 Dec 2026.
- **Monorepo:** `client/` uses Next.js, React, TypeScript, and Tailwind; `server/` uses Node.js, Express, TypeScript, MongoDB/Mongoose, and Zod.

## Engineering

- Inspect existing files before editing; preserve working code and do not rebuild working features.
- Use TypeScript only; avoid `any`.
- Use mocked tests only; never call live external APIs from tests.
- Never run `git commit` or `git push`; the user commits manually.
- Deployment is planned for later (Vercel client, Render server, MongoDB Atlas). Do not configure it unless explicitly requested.

## Audit and AI

- Use real data only. Never invent PageSpeed scores or claim a check that was not run.
- Represent unavailable metrics as “unavailable”, never as zero.
- Clearly distinguish measured audit results from AI-generated suggestions in the UI and PDFs.
- Ground AI recommendations in actual audit findings; group them by High / Medium / Low priority and include a brief business reason.
- If AI fails, retain audit results and provide a safe retry.
- Never send a person's name, email, or business name to the AI service.
- Disclose in the UI that audit findings are processed by an AI provider.
- Handle invalid URL, unreachable website, API quota limit, and AI failure with helpful messages.

## Privacy and security

- Collect only personal data needed for follow-up and show a short privacy note near the form.
- Accept public URLs only. Preserve SSRF protections: reject localhost, private IPs, and internal hosts.
- Keep secrets in environment variables; never commit or expose API keys.
- Never expose stack traces or internal errors to the browser.
- Protect every admin endpoint with authentication and role-based authorization.

## Product rules

- Lead statuses: New, Contacted, Proposal Sent, Won, Closed.
- Brand audit and proposal PDFs for Rabeeb Codes Technologies.
- Audit PDFs include the URL, date, scores, key findings, recommendations, analysis source (Google PageSpeed Insights), and a note that results may change over time.
- Label proposal prices and timelines as estimates, not commitments.

## Accessibility

- Use semantic HTML, labels, visible focus states, and sufficient contrast.
