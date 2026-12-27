# Vercel Production Setup

The live site needs the Firebase client config and the server-side secrets set as
Vercel environment variables. Do not paste real values into the repository or into
docs. Copy them from the Firebase console and the Google Cloud console instead.

## 1. Open the Vercel project settings
1. Open your project in the Vercel dashboard.
2. Click **Settings**, then **Environment Variables**.

## 2. Add the variables
Set each variable for the **Production** environment (and Preview if you test there).
The full list, with descriptions, is in `.env.example`.

| Variable | Where to get the value |
|----------|------------------------|
| `NEXT_PUBLIC_FIREBASE_API_KEY` ... `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase console > Project settings > Your apps |
| `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` | Firebase console > Project settings > Service accounts (mark the private key as **Sensitive**) |
| `GCP_PROJECT_ID`, `GCP_LOCATION`, `VERTEX_AI_MODEL` | Google Cloud console. Vertex AI credentials need a service account with the Vertex AI User role; see the note below. |

The Firebase web config values are public identifiers, but they still belong in
the Vercel settings, not in the repository.

**Vertex AI credentials:** the app authenticates with Application Default Credentials.
Vercel does not provide ADC by default, so configure Google Cloud access for the
deployment (for example Workload Identity Federation) or the AI routes will report
"not configured" until that is in place.

## 3. Redeploy
After adding the variables:
1. Open the **Deployments** tab.
2. Open the latest deployment's menu and choose **Redeploy**.
