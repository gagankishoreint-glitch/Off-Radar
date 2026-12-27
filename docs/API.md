# API Reference

All routes are Next.js route handlers under `src/app/api`. Errors use JSON
`{ "error": "..." }` with a generic message. Details are logged on the server only.

## Authentication and limits

| Route | Auth | Rate limit | Notes |
|-------|------|-----------|-------|
| `GET /api/ai/status` | none | none | Returns `{ configured }` only. Never calls the model. |
| `POST /api/ai/career-chat` | Firebase ID token | 20 req/min per user | |
| `POST /api/ai/analyze-resume` | Firebase ID token | 20 req/min per user | |
| `POST /api/ai/compare-offers` | Firebase ID token | 20 req/min per user | |
| `POST /api/parse-resume` | none (AI enhancement needs a token) | 30 req/min per IP | DOCX only, max 5 MB |

Send the token as `Authorization: Bearer <Firebase ID token>`. The client helper
is `authorizedFetch` in `src/lib/api/authorized-fetch.ts`.

The AI routes check, in order: authentication, the per-user rate limit, and then
whether AI is configured. Callers who are not signed in learn nothing about
server configuration.

The rate limiter is in memory (`src/lib/server/rate-limit.ts`). It applies per
server instance, so on serverless hosts the effective limit can be higher than
the nominal one. Move it to a shared store (for example Redis or Firestore) if
abuse becomes a concern.

## Request limits

| Limit | Value |
|-------|-------|
| JSON request body | 64 KB |
| Resume upload | 5 MB |
| Resume text | 20,000 characters |
| Chat message | 2,000 characters |
| Chat history | 12 messages, 4,000 characters each |
| Offers per request | 5 |
| Offer CTC | 0–500 LPA (lakhs per annum) |
| Preference weights | numbers from 0 to 1 |

## `GET /api/ai/status`

```json
{ "configured": true }
```

## `POST /api/ai/career-chat`

```json
{
  "message": "Is a 20 LPA offer from a service company worth taking?",
  "conversationHistory": [{ "role": "user", "content": "..." }],
  "context": {
    "resumeText": "optional",
    "offers": [{ "company": "Acme", "role": "SDE I", "ctc": 20 }]
  }
}
```

Response: `{ "success": true, "response": "...", "timestamp": "..." }`

## `POST /api/ai/analyze-resume`

```json
{ "resumeText": "...", "targetRole": "optional", "targetCompany": "optional" }
```

Response: `{ "success": true, "analysis": {...}, "recommendations": [...], "timestamp": "..." }`

## `POST /api/ai/compare-offers`

```json
{
  "offer1": { "company": "Acme", "role": "SDE I", "ctc": 20 },
  "offer2": { "company": "Beta", "role": "SDE I", "ctc": 18 },
  "userPreferences": { "salaryWeight": 0.3, "learningWeight": 0.35, "wlbWeight": 0.2, "brandWeight": 0.15 }
}
```

Response: `{ "success": true, "comparison": {...}, "timestamp": "..." }`

## `POST /api/parse-resume`

`multipart/form-data` fields:

- `file` (required): a `.docx` file, 5 MB at most
- `useAI` (optional): `"true"` to request AI enhancement (sign-in required)
- `requiredKeywords` (optional): comma-separated keywords
- `targetCompany` (optional)

Response: `{ "text": "...", "analysis": {...}, "aiAnalysis": null | {...}, "aiAvailable": boolean }`

PDF files are parsed in the browser with PDF.js. The worker is copied to
`/public/pdf.worker.min.mjs` by `scripts/copy-pdf-worker.mjs`.
