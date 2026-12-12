# AI Context for Sign-Bridge

## Project overview

Sign-Bridge is a Next.js 16, React 19 and TypeScript application for:

- converting English/Hindi text or browser speech into ISL gloss tokens
- rendering authored signs on a Three.js 3D avatar
- performing experimental browser camera sign recognition

It is not a certified interpreter or a single shared AI model.

## Architecture map

- `app/`: App Router pages, layout, global styles and API routes
- `components/avatar/`: Three.js avatar, sign queue and authored animations
- `components/sign/`: camera stage, training, validation and transcript UI
- `lib/`: translation, speech, MediaPipe and recognition logic
- `lib/sign/`: static K-NN, DTW, temporal forest, tracking and storage modules
- `public/models/`: datasets, trained model artifacts and provenance JSON
- `public/mediapipe/`: self-hosted model and WASM assets
- `scripts/`: dataset preparation, training and evaluation
- `test/`: Node test suite and optional browser checks
- `docs/`: essential current technical documentation

Main entry points:

- `app/page.tsx`
- `app/layout.tsx`
- `app/api/translate-isl/route.ts`
- `app/api/transcribe-speech/route.ts`
- `app/api/sign/sentence/route.ts`
- `components/avatar/AvatarPlayer.tsx`
- `lib/sign/use-sign-recognition.ts`

## Core workflows

- **Text translation:** client code calls `lib/islTranslator.ts`; the API route
  calls Gemini when configured and falls back to offline rules.
- **Avatar:** `AvatarPlayer.tsx` receives gloss requests, resolves animations,
  loads `public/models/ybot.glb`, and plays Three.js bone frames.
- **Static camera recognition:** MediaPipe landmarks become normalized features;
  `KnnSignRecognizer` compares bundled or personal samples.
- **Word recognition:** tracked hand sequences become temporal features;
  `TemporalForest` decodes the shipped random forest.
- **Personal training:** browser camera samples are stored in IndexedDB and
  combined with bundled reference data.
- **Speech:** browser speech APIs are used for live/voice input; an optional
  offline worker loads a Whisper model for supported languages.
- **Validation:** sign sessions can be recorded, exported and evaluated locally.

## Development guidelines

- Prefer the existing `app/`, `components/`, `lib/` and `scripts/` boundaries.
- Keep API contracts and recognition model inputs/outputs stable.
- Reuse `lib/islVocabulary.ts`, `lib/sign/features.ts`, stores and existing types.
- Preserve browser-storage migration behavior and data provenance fields.
- Do not overwrite or regenerate model/dataset artifacts unless the task
  explicitly covers data preparation or model training.
- Add or update focused tests in `test/` for behavioral changes.
- Do not claim commercial rights for datasets or models.

## Verified commands

```powershell
npm ci
npm run dev
npm run coverage:sign -- --check
npm run typecheck
npm test
npm run build
npm run check
npm run test:browser
```

Model and dataset scripts live in `scripts/`; see `public/models/SIGN-DATA.md`
before downloading or rebuilding external data.

## Working constraints

- Preserve `GEMINI_API_KEY` server-side; never prefix it with `NEXT_PUBLIC_`.
- Preserve source, license and model restrictions.
- Keep camera frames on-device unless a feature explicitly sends text/audio.
- Do not modify or delete model/dataset provenance JSON.
- Run targeted tests first, then `npm run check` for complete validation.
- If a change alters Next.js routes or metadata, read the relevant
  `node_modules/next/dist/docs/` guidance before editing.
