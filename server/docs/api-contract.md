# API contract

Base path: `/api`. Every response uses the envelope `{ "success": boolean, "message": string, "data"?: ..., "code"?: string }`. Errors never include stack traces.

| Area | Auth | Sections |
|---|---|---|
| Public audit endpoints (`/api/audits…`) | None | [Audit API](#audit-api-public) |
| Public follow-up request (`POST /api/leads`) | None | [Leads (public)](#post-apileads-public) |
| Login (`/api/auth…`) | Credentials / Bearer token | [Authentication](#authentication) |
| Admin (`/api/admin…`) | Bearer token, role `admin` or `staff` | [Admin API](#admin-api-authenticated) |

# Audit API (public)

These routes are unauthenticated.

## `POST /api/audits`

Creates an audit, calls Google PageSpeed Insights, saves the result, and responds **synchronously after the provider request finishes**. A pending MongoDB record is created before the provider call.

### Request

`Content-Type: application/json`

```json
{
  "websiteUrl": "https://example.com",
  "device": "desktop"
}
```

| Field | Required | Validation |
|---|---:|---|
| `websiteUrl` | Yes | String, trimmed, maximum 2048 characters, valid URL, HTTP or HTTPS only. Local/private IPs, internal hostnames, and hostnames resolving to non-public IPs are rejected. |
| `device` | No | `desktop` or `mobile`; defaults to `desktop`. One request runs one strategy. Mobile and desktop are not run in parallel by this endpoint. |

The request object is strict; unknown fields are rejected.

### Successful resource creation

HTTP `201` is returned whether the audit completed or the PageSpeed operation failed. Provider failures are persisted as an audit resource rather than returned as an HTTP error.

Completed:

```json
{
  "success": true,
  "message": "Audit completed",
  "data": {
    "_id": "<MongoDB ObjectId>",
    "websiteUrl": "https://example.com/",
    "status": "completed",
    "device": "desktop",
    "scores": {
      "performance": null,
      "accessibility": null,
      "best-practices": null,
      "seo": null
    },
    "metrics": {
      "firstContentfulPaint": {
        "value": null,
        "displayValue": null,
        "available": false
      },
      "largestContentfulPaint": {
        "value": null,
        "displayValue": null,
        "available": false
      },
      "speedIndex": {
        "value": null,
        "displayValue": null,
        "available": false
      },
      "totalBlockingTime": {
        "value": null,
        "displayValue": null,
        "available": false
      },
      "cumulativeLayoutShift": {
        "value": null,
        "displayValue": null,
        "available": false
      }
    },
    "findings": [],
    "recommendationsStatus": "not_requested",
    "aiSummary": null,
    "recommendations": [],
    "recommendationsGeneratedAt": null,
    "recommendationsModel": null,
    "recommendationsFailureCode": null,
    "failureCode": null,
    "failureReason": null,
    "createdAt": "<ISO date>",
    "__v": 0
  }
}
```

This is a response-shape example only; scores and metrics above are deliberately unavailable placeholders, not measured results. Actual completed audit scores are percentages from Lighthouse; metric values and display values come from PageSpeed.

Failed provider request returns HTTP `201` with the same envelope and `data.status: "failed"`, plus a safe `failureCode` and `failureReason`. For example:

```json
{
  "success": true,
  "message": "Audit failed",
  "data": {
    "status": "failed",
    "failureCode": "PAGESPEED_RATE_LIMITED",
    "failureReason": "Google PageSpeed is rate-limiting requests. Try again later."
  }
}
```

`pending` is a persisted transitional status while the synchronous request is in progress. A `GET` made during that interval can return it; the `POST` does not normally respond with pending.

### Errors

Error envelope:

```json
{
  "success": false,
  "message": "Request validation failed",
  "code": "VALIDATION_ERROR",
  "details": []
}
```

| HTTP | Condition | Response details |
|---:|---|---|
| `400` | Zod request or ID validation failure | `code: "VALIDATION_ERROR"` and Zod `details`. |
| `400` | Private/local target | `code: "PRIVATE_WEBSITE_URL"`; message: `Private and local website addresses are not allowed`. |
| `400` | DNS resolution failure | `code: "WEBSITE_DNS_FAILED"`; message: `The website hostname could not be resolved`. |
| `404` | Valid-format ObjectId not found | `code: "AUDIT_NOT_FOUND"`; message: `Audit not found`. |
| `429` | Global rate limit exceeded | Rate limiter response; default message is `Too many requests, please try again later.` |
| `500` | Unexpected request/database error | `{"success":false,"message":"An unexpected error occurred","code":"INTERNAL_ERROR"}`. |

Provider errors such as timeout and rate limit are saved on the audit and returned inside the HTTP `201` resource response, not as `4xx`/`5xx`.

## `GET /api/audits/:id`

No request body. `id` must be a 24-character hexadecimal MongoDB ObjectId.

Found response: HTTP `200` with:

```json
{
  "success": true,
  "message": "Audit retrieved",
  "data": {
    "_id": "<MongoDB ObjectId>",
    "status": "completed",
    "scores": {},
    "metrics": {},
    "findings": [],
    "recommendationsStatus": "not_requested",
    "aiSummary": null,
    "recommendations": [],
    "createdAt": "<ISO date>"
  }
}
```

The saved `data` contains the audit fields described above; values depend on the stored document and its status. Invalid ID returns HTTP `400` with the validation error envelope. A valid but absent ID returns HTTP `404` with `code: "AUDIT_NOT_FOUND"`.

## `GET /api/audits/:id/report.pdf`

Downloads a branded PDF report for an audit. The ID must be a 24-character hexadecimal MongoDB ObjectId. No request body or authentication is required. Only audits with `status: "completed"` can be downloaded.

Success returns HTTP `200` with a PDF byte stream and these headers:

```http
Content-Type: application/pdf
Content-Disposition: attachment; filename="nexora-audit-example.com-2026-12-12.pdf"
```

The hostname in the filename is sanitized, and the date is the audit's `createdAt` date in UTC. The report includes stored PageSpeed category scores and core metric display values, deterministic measured findings and summary, and AI suggestions only when `recommendationsStatus` is `completed`. Missing scores and metrics are shown as unavailable. It does not include contact details, secrets, or internal failure details.

The endpoint has a separate limit of 20 requests per 10 minutes per IP.

| HTTP | Condition | Response |
|---:|---|---|
| `400` | Invalid ID format | Standard validation error envelope, `code: "VALIDATION_ERROR"`. |
| `404` | Valid-format ID not found | Standard error envelope, `code: "AUDIT_NOT_FOUND"`. |
| `409` | Audit status is not `completed` | `{"success":false,"message":"A PDF report is available only for completed audits","code":"AUDIT_NOT_COMPLETED"}`. |
| `429` | Report endpoint rate limit exceeded | `{"success":false,"message":"Too many PDF report requests. Please try again later.","code":"REPORT_RATE_LIMITED"}`. |
| `500` | Unexpected generation or request error | `{"success":false,"message":"An unexpected error occurred","code":"INTERNAL_ERROR"}`. |

## `POST /api/audits/:id/recommendations`

No request body. The ID uses the same 24-character hexadecimal validation as `GET /api/audits/:id`. The endpoint accepts only completed audits and calls the configured Google Gemini model using stored audit data; it does not send the website URL or contact data. The API key is sent in the `x-goog-api-key` request header, not in the URL. A successfully generated result is stored and returned in the standard success envelope:

Illustrative response shape only; the summary and recommendation below are not results from a real audit.

```json
{
  "success": true,
  "message": "AI recommendations ready",
  "data": {
    "_id": "<MongoDB ObjectId>",
    "recommendationsStatus": "completed",
    "aiSummary": "A plain-language summary based only on the stored audit findings. The summary contains two to four sentences.",
    "recommendations": [
      {
        "priority": "High",
        "title": "Review image delivery",
        "action": "Review the image optimization finding and reduce unnecessary image bytes.",
        "businessReason": "Reducing image transfer can improve the experience for visitors on slower connections.",
        "relatedFindings": ["Properly size images"]
      }
    ],
    "recommendationsGeneratedAt": "<ISO date>",
    "recommendationsModel": "gemini:<configured model>",
    "recommendationsFailureCode": null
  }
}
```

The endpoint returns the full audit in `data`, including measured scores, metrics, and findings. If `recommendationsStatus` is already `completed`, the saved result is returned without another provider call. Failed attempts can be retried with another POST. The endpoint has a separate limit of five requests per 10 minutes per IP.

| HTTP | Condition | Response |
|---:|---|---|
| `404` | Valid-format ID not found | Standard error envelope, `code: "AUDIT_NOT_FOUND"`. |
| `409` | Audit status is not `completed` | `{"success":false,"message":"Recommendations require a completed audit","code":"AUDIT_NOT_COMPLETED"}`. |
| `429` | Endpoint rate limit exceeded | `{"success":false,"message":"Too many recommendation requests. Please try again later.","code":"AI_RATE_LIMITED","retryAllowed":true}`. |
| `502` | AI unavailable or invalid structured response | Safe code `AI_UNAVAILABLE` or `AI_INVALID_RESPONSE`, with `retryAllowed: true`. Empty, blocked, or safety-filtered Gemini responses use `AI_INVALID_RESPONSE`. |
| `503` | Gemini is not configured | Safe code `AI_NOT_CONFIGURED`, with `retryAllowed: true`. Missing configuration message: `AI recommendations are not available right now.` |
| `429` | Gemini provider rate limit | Safe code `AI_RATE_LIMITED`, with `retryAllowed: true`. |
| `504` | AI request timed out | Safe code `AI_TIMEOUT`, with `retryAllowed: true`. |

On provider failure, the audit's measured results remain unchanged; only `recommendationsStatus` and `recommendationsFailureCode` are updated. The stored failure code is one of `AI_NOT_CONFIGURED`, `AI_TIMEOUT`, `AI_RATE_LIMITED`, `AI_INVALID_RESPONSE`, or `AI_UNAVAILABLE`; raw provider messages are not returned or stored.

## Stored fields and provider behavior

- Stored fields: `websiteUrl`, `status`, `device`, `scores`, `metrics`, `findings`, `recommendationsStatus`, optional `aiSummary`, structured `recommendations`, optional `recommendationsGeneratedAt`, `recommendationsModel`, and `recommendationsFailureCode`, `failureCode`, `failureReason`, and `createdAt`. `updatedAt` is disabled.
- `scores` contains performance, accessibility, best-practices, and SEO percentages or `null`.
- `metrics` contains FCP, LCP, Speed Index, TBT, and CLS values, display values, and an availability flag.
- `findings` contains scored Lighthouse audits below 1 with title, description, display value, category, score, and opportunity savings when present.
- AI input is limited to device, the four category scores, the five core metrics, and up to 15 lowest-scoring eligible findings. Finding descriptions are link-stripped and truncated to 300 characters.
- AI output is validated as structured JSON; related finding titles are checked against the audit. AI suggestions are not measured PageSpeed results.
- `GEMINI_API_KEY` and `GEMINI_MODEL` are optional environment settings. The app starts without either value, but recommendation requests return `AI_NOT_CONFIGURED` if either is missing. The recommendation integration uses Google's `generateContent` REST API via built-in `fetch`; no Gemini SDK is used. `recommendationsModel` stores `gemini:<model>`.
- No explicit PageSpeed `source` field is stored; the provider source is implicit in the service. The date field is `createdAt`.
- The provider timeout is 30 seconds per PageSpeed request. A POST selects only its requested strategy; comparing both devices requires two requests.
- CORS allows the single configured `CLIENT_URL` (default `http://localhost:3000`); it does not allow arbitrary origins.


# Leads (public)

## `POST /api/leads` (public)

Lets a visitor ask for a follow-up on a completed audit. Rate limit: 5 requests per 10 minutes per IP.

```json
{ "audit": "<audit ObjectId>", "email": "owner@example.com", "name": "Optional", "businessName": "Optional", "message": "Optional", "consent": true }
```

- The object is strict: unknown fields (including `websiteUrl`) are rejected. The website URL is derived server-side from the audit.
- `email` and `consent: true` are required. `audit` is optional but the web app always sends it. `name`, `businessName` and `message` are optional.
- A repeat request for the same audit and email updates the existing lead instead of creating a duplicate.
- Response: `201` with `data: { "_id": "<lead id>" }` only. No lead data is echoed back.
- Errors: `400` validation (`VALIDATION_ERROR`), `404` audit not found, `429` rate limited.

Personal details (name, email, business name, message) are stored only on the lead. They are never sent to Google PageSpeed or Gemini.

# Authentication

## `POST /api/auth/login`

```json
{ "email": "admin@example.com", "password": "..." }
```

Success: `200` with `data: { "token": "<JWT>", "user": { "_id", "name", "email", "role" } }`. The token is an HS256 JWT containing only the user id. Role and `active` are re-read from the database on every request.
Failure: `401` `INVALID_CREDENTIALS` (same response for unknown email, wrong password and disabled account). Rate limit: 10 failed attempts per 15 minutes per IP, then `429`. `503 AUTH_NOT_CONFIGURED` when `JWT_SECRET` is missing.

## `GET /api/auth/me`

Requires `Authorization: Bearer <token>`. Returns the current user (`data: { _id, name, email, role }`).

# Admin API (authenticated)

Every route below requires `Authorization: Bearer <token>`. Missing, malformed, expired, forged or `alg: none` tokens return `401 UNAUTHENTICATED`. Tokens of disabled or deleted users return `401`. Routes marked **admin** return `403 FORBIDDEN` for the `staff` role. Responses carry `Cache-Control: no-store`.

| Method | Path | Role | Description |
|---|---|---|---|
| GET | `/api/admin/stats` | admin, staff | Analytics: `totalAudits`, `completedAudits`, `failedAudits`, `auditsLast7Days`, `totalLeads`, `newLeads`, `leadsLast7Days`, `leadsByStatus`. |
| GET | `/api/admin/audits` | admin, staff | Paged audit list with linked lead (if any). Query: `page`, `limit` (max 100), `search` (URL), `status`. |
| GET | `/api/admin/audits/:id` | admin, staff | Full audit including findings and AI recommendations. |
| GET | `/api/admin/leads` | admin, staff | Paged list. Query: `page`, `limit`, `search`, `status`, `assignedTo` (user id or `unassigned`). Returns `{ items, total, page, limit }`. |
| GET | `/api/admin/leads/:id` | admin, staff | Lead, linked audit, proposals. |
| PATCH | `/api/admin/leads/:id` | admin, staff | Body: `status` (`new`, `contacted`, `proposal_sent`, `won`, `closed`) and/or `assignedTo` (user id or `null`). At least one field required. |
| POST | `/api/admin/leads/:id/notes` | admin, staff | Body: `{ "body": "..." }` (1 to 4000 chars). Author is taken from the token, not the body. |
| DELETE | `/api/admin/leads/:id` | **admin** | Deletes the lead and its proposals. |
| POST | `/api/admin/leads/:id/proposals` | admin, staff | Body: `{ "findingTitles": ["..."] }`. Builds an editable draft from the selected findings of the lead's audit (titles not present in the audit are ignored). |
| GET | `/api/admin/proposals/:id` | admin, staff | Proposal draft. |
| PUT | `/api/admin/proposals/:id` | admin, staff | Full edit: `title`, `clientName`, `businessName`, `objectives[]`, `services[{name, description, estimatedCost}]`, `deliverables[]`, `timeline`, `currency` (`USD`, `EUR`, `GBP`, `PKR`), `assumptions`. Strict schema; costs must be finite and non-negative. |
| DELETE | `/api/admin/proposals/:id` | admin, staff | Deletes the proposal. |
| GET | `/api/admin/proposals/:id/pdf` | admin, staff | Branded proposal PDF (`application/pdf`, attachment). Prices and timelines are labelled as estimates. |
| GET | `/api/admin/team` | admin, staff | Active users (id, name, email, role), used for assignment. |
| POST | `/api/admin/team` | **admin** | Create a team member: `name`, `email`, `password` (12 to 128 chars), `role` (`admin` or `staff`, default `staff`). |

Common admin errors: `400 VALIDATION_ERROR` (body, query, or malformed id), `401`, `403`, `404` (`LEAD_NOT_FOUND`, `AUDIT_NOT_FOUND`, `PROPOSAL_NOT_FOUND`), `409` (duplicate team email), `429` (admin limiter: 1000 requests per 15 minutes per IP).
