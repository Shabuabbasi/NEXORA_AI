# NEXORA AI

NEXORA AI is a full-stack Website Intelligence and Growth Studio assessment project.

The repository is organized as one monorepo with two independently runnable applications:

- `client/` - Next.js frontend
- `server/` - Express + TypeScript backend

## Prerequisites

- Node.js 20 or newer
- npm
- MongoDB when database-backed features are implemented

## Initial setup

Install dependencies independently in each application:

```powershell
cd D:\NEXORA_AI\client
npm install

cd D:\NEXORA_AI\server
npm install
```

The existing server environment file should be moved to `server/.env` and must not be committed. Create or update it from the safe template:

```powershell
cd D:\NEXORA_AI\server
Copy-Item .env.example .env
```

Replace every placeholder value locally. Never commit `.env` or real credentials.

## Run the frontend

```powershell
cd D:\NEXORA_AI\client
npm run dev
```

Open `http://localhost:3000`.

## Run the backend

```powershell
cd D:\NEXORA_AI\server
npm run dev
```

The backend listens on `http://localhost:5000` by default.

Health check:

```text
GET http://localhost:5000/api/health
```

## Build and start

Frontend:

```powershell
cd D:\NEXORA_AI\client
npm run build
npm start
```

Backend:

```powershell
cd D:\NEXORA_AI\server
npm run build
npm start
```

## Environment variables

The server expects:

- `PORT`
- `CLIENT_URL`
- `MONGODB_URI`
- `GEMINI_API_KEY` (optional; required for AI recommendations)
- `GEMINI_MODEL` (optional at startup; required for AI recommendations)
- `PAGESPEED_API_KEY`

PageSpeed audits require `PAGESPEED_API_KEY`. The key is read and used by the server only; it is never returned to the frontend. `MONGODB_URI` is also required for audit persistence.
AI recommendations use Google's Gemini `generateContent` API. The server starts without Gemini configuration; recommendation requests return `AI_NOT_CONFIGURED` unless both Gemini variables are set.

## Google PageSpeed Insights audits

`POST /api/audits` validates that the target is an HTTP/HTTPS public website, creates a pending MongoDB audit, requests Google PageSpeed Insights with the selected Lighthouse strategy, and saves the returned scores, metrics, findings, and final status. Supported `device` values are `desktop` and `mobile`; the default is `desktop`.

The request is synchronous and the provider request times out after 30 seconds. On provider failures the audit is saved with `status: "failed"`, plus a safe failure code and user-facing reason. Private IP addresses, local/internal hostnames, and hostnames resolving to non-public IP addresses are rejected before contacting Google.

Example request:

```http
POST /api/audits
Content-Type: application/json
```

```json
{
  "websiteUrl": "https://example.com",
  "device": "desktop"
}
```

Example response shape (illustrative only; actual metric values come from PageSpeed, and unavailable values remain `null`):

```json
{
  "success": true,
  "message": "Audit completed",
  "data": {
    "_id": "<audit-id>",
    "websiteUrl": "https://example.com/",
    "device": "desktop",
    "status": "completed",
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
      }
    },
    "findings": [],
    "failureCode": null,
    "failureReason": null
  }
}
```

Retrieve the persisted result with `GET /api/audits/:id`.

Lighthouse results depend on the target website, network conditions, and Google’s test environment; scores can vary between runs. Some audits or metrics may be unavailable, in which case values are represented as `null` and availability is marked explicitly. Google API quota, permissions, and service availability apply. URL DNS checks reduce SSRF risk, but remote DNS can theoretically change after validation and before Google resolves the website.

## Secret handling

An earlier environment file contained real-looking credentials. Those credentials must be considered exposed and rotated. Do not add `.env` files or credentials to Git.
