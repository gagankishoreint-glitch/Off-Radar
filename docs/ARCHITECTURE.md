# Architecture Documentation

## System Overview
This is a block-based collaborative workspace application (Notion-lite) with **AI-powered career insights**. It uses a hybrid data approach:
1. **Client**: rich interaction, optimistic updates, local caching (Zustand).
2. **Server**: route handlers that verify Firebase ID tokens, rate-limit, validate input, and call Vertex AI.
3. **Backend**: Optional Firebase/GCP integration. Without configuration the app runs in offline mode and AI is disabled.

## Data Model

### core types
```typescript
export type BlockType = 'paragraph' | 'heading-1' | 'heading-2' | 'heading-3' | 'bullet-list' | 'numbered-list' | 'to-do' | 'quote' | 'code' | 'image' | 'divider';

export interface Block {
  id: string;
  type: BlockType;
  content: string; // HTML or JSON
  properties?: Record<string, any>; // checked, language, url, etc.
  parentId: string | null; // For nested blocks (like inside columns)
  order: number;
}

export interface Page {
  id: string;
  workspaceId: string;
  title: string;
  icon?: string;
  coverImage?: string;
  createdAt: number;
}
```

## Backend Architecture (New)

### Firebase Services
- **Authentication**: Email/Password + Google OAuth
- **Admin SDK**: Verifies Firebase ID tokens on the server (`src/lib/firebase/admin.ts`). Firestore is not used yet; user data lives in the browser.

### Google Cloud Platform
- **Vertex AI (Gemini)**: Resume analysis, offer comparison, career chatbot. Called through `@google/genai` (`src/lib/ai/gemini-client.ts`).

### Graceful Degradation
- All AI features are **optional enhancements**
- App works fully in offline mode (local storage only)
- Firebase or GCP not configured → regular features work; AI routes return 503 with `configured: false`
- Configured → AI routes accept requests from signed-in users within the rate limit
- Blank environment values count as missing

## API Routes (Next.js App Router)

All routes are listed with their auth and limits in `docs/API.md`.

- `POST /api/parse-resume` - Resume text extraction (PDF/DOCX). Optional AI enhancement for signed-in users.
- `POST /api/ai/analyze-resume`, `POST /api/ai/compare-offers`, `POST /api/ai/career-chat` - Gemini features. Require a Firebase ID token.
- `GET /api/ai/status` - Returns `{ configured }` only. Public and never calls the model.

The editor's document state is stored locally (Zustand), so there are no document or block API routes.

## Editor Engine
The editor is NOT a single ContentEditable. It is a list of **Block Component** wrappers.
- **BlockWrapper**: Handles drag handle, options menu, and focus management.
- **ContentEditable**: Inside each block for text.

## Persistence Strategy
- **Local**: `localStorage` via Zustand `persist` middleware. Stores are versioned (`version: 1`) and migrate older data.
- **Remote**: Not implemented. Firestore sync was planned but is not wired up.

## AI Integration Points

### 1. Resume Scanner
- Upload DOCX/PDF → Extract text (existing)
- **NEW**: Optional AI analysis (skills, projects, ATS score)
- **NEW**: Personalized improvement suggestions

### 2. Offer Comparison
- Manual offer comparison (existing)
- **NEW**: AI-generated insights and recommendations
- **NEW**: Long-term career impact analysis

### 3. Career Chatbot (New)
- Conversational AI advisor
- Context-aware (knows user's resume and offers)
- Personalized career guidance

## Environment Configuration

Required for AI features:
```env
# Firebase Client
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
# Firebase Admin (Server)
FIREBASE_ADMIN_PRIVATE_KEY=...
# Google Cloud Vertex AI
GCP_PROJECT_ID=...
GCP_LOCATION=global
VERTEX_AI_MODEL=gemini-3.5-flash-lite
```

See `docs/FIREBASE_SETUP.md` for complete setup guide.
