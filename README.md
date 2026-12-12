# Sign-Bridge

Sign-Bridge is an academic Indian Sign Language (ISL) prototype with two
separate workflows:

- **Text or speech to sign:** translate English or Hindi text into gloss tokens
  and play authored movements on a 3D avatar.
- **Sign to text:** use browser camera landmarks for experimental on-device
  sign recognition and transcript building.

The workflows do not share one AI model. Recognition results are experimental
and are not a substitute for a qualified ISL interpreter or Deaf signer review.

**Maintainer:** [abhinavraj5](https://github.com/abhinavraj5)  
**Repository:** [abhinavraj5/sign-bridge](https://github.com/abhinavraj5/sign-bridge)

## Prerequisites

- Node.js 20.9 or newer
- npm
- A modern browser with camera, microphone and WebGL support

## Install and run

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

`GEMINI_API_KEY` is optional and must remain server-side. Without it, text
translation uses the local rule-based fallback.

## Verification commands

```powershell
npm run coverage:sign -- --check
npm run typecheck
npm test
npm run build
npm run check
npm run test:browser
```

`npm run check` runs coverage validation, TypeScript, the Node test suite and
the production build. Browser tests require a running app and may depend on
camera, microphone and device permissions.

## Project structure

```text
app/                 Next.js routes, API handlers, layouts and styles
components/          Avatar and sign-workflow UI components
lib/                 Translation, speech, recognition and browser storage logic
public/models/       Recognition data and trained model artifacts
public/mediapipe/    Self-hosted MediaPipe models and runtime assets
scripts/             Dataset preparation and model evaluation tools
test/                Node and optional browser test suites
docs/                Essential current technical documentation
```

## Architecture

The browser owns camera and microphone interaction, landmark processing and
avatar rendering. Next.js server routes are used for online translation and
speech-related operations. `lib/sign/` implements static and temporal sign
recognition, while `components/avatar/` renders authored signs on the 3D avatar.

Dataset and training details are in [public/models/SIGN-DATA.md](public/models/SIGN-DATA.md)
and [docs/sign-status.md](docs/sign-status.md).

## Documentation
- [AI context](AI_CONTEXT.md)
- [Current sign workflow status](docs/sign-status.md)
- [Third-party and dataset notices](THIRD_PARTY_NOTICES.md)

## Known limitations

- Camera and word recognition remain experimental.
- Offline speech requires an internet connection for the first model download.
- Browsers and devices can differ in MediaPipe and WebGL behavior.
- The shipped combined temporal word weights inherit research/academic-use
  restrictions. They are not presented as licensed for commercial use.

## Acknowledgements

Sign-Bridge preserves third-party dataset, model, avatar and library terms in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), asset-local attribution
files, and provenance manifests. These notices do not grant additional rights
or ownership of third-party components.
