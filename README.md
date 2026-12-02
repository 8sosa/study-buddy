# Study Buddy

Upload a PDF or Word document and Study Buddy turns it into a short course:

1. **Modules.** The document is split into 10-20 minute modules that follow its own structure.
2. **Energised lessons.** Each module is rewritten in plain language for the document's level, with a hook, examples, analogies, key terms, a recap and generated SVG illustrations.
3. **Quizzes.** Every module ends with a quiz pitched at the standard of the *original* document (multiple choice, plus marked short answers from secondary level up). Pass mark is 70%; retries get fresh questions.

Levels are detected automatically: early primary, upper primary, lower secondary, upper secondary, undergraduate, postgraduate and professional.

## Stack

- Next.js 15 (App Router) + TypeScript, plain CSS modules
- Claude Opus 5.5 via the official `@anthropic-ai/sdk`, using structured outputs, with server-side refusal fallbacks enabled
- `unpdf` for PDF text and `mammoth` for DOCX, both run in the browser; scanned PDFs with no text layer are read by Claude directly
- Courses and progress are stored in the browser (IndexedDB). There are no accounts or database yet.

## Run it

```bash
npm install
cp .env.example .env.local   # then paste your ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

Without an API key the app runs in **demo mode** with placeholder lessons and quizzes, so you can click through the flow.

## Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import `8sosa/study-buddy`. Vercel detects Next.js, so no build settings are needed.
2. Under **Environment Variables**, add `ANTHROPIC_API_KEY`.
3. Click **Deploy**. Every push to `main` redeploys automatically.

Notes:
- Documents are read in the browser and only their text is sent to the server, so Vercel's 4.5 MB request limit doesn't block large files. Scanned PDFs (no selectable text) are the exception: they are sent whole, so they must be under 4 MB.
- Lesson generation can take 30-90 seconds. The API routes set `maxDuration = 300`, which Vercel allows with Fluid compute (on by default for new projects).

## Where things live

- `src/lib/prompts.ts`: all prompts, level guidance and output schemas
- `src/app/api/course`: upload, text extraction, level detection and module split
- `src/app/api/lesson`: illustrated lesson for one module
- `src/app/api/quiz` and `src/app/api/grade`: quiz generation and short-answer marking
- `src/components`: lesson and quiz screens
