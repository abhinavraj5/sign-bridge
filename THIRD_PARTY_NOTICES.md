# Third-Party Notices

## Purpose

This notice preserves source and dependency attribution for Sign-Bridge. It
does not grant ownership or additional rights to third-party components.

## Adapted source provenance

Sign-Bridge contains adapted and extended source components originating from
a historical public source baseline. Preserve any corresponding source hashes,
copyright notices and license terms when redistributing this project.

This provenance identifies source lineage only. It does not establish a
license or copyright transfer. The source repository's reuse permissions
remain unresolved.

## Avatar and animation assets

- Y Bot avatar: Adobe Mixamo.
- Animation source and hashes: `components/avatar/animation-source.json`
- Attribution details: `public/models/ATTRIBUTION.md`

## MediaPipe and model assets

- MediaPipe runtime and model assets: Google/MediaPipe.
- Runtime package: `@mediapipe/tasks-vision`.
- Model and checksum notes: `public/mediapipe/SIGNER-MODELS.md`
- Gesture recognizer and related terms: `public/models/SIGN-DATA.md`

## Speech and AI services

- Whisper Tiny: `onnx-community/whisper-tiny`, based on OpenAI Whisper Tiny.
- Google Gemini API for optional server-side translation/transcription.
- Hugging Face Transformers runtime.

No license in this file changes the separate restrictions of bundled datasets
or trained model weights.

## npm dependencies

The dependency manifest and lockfile identify the installed package ecosystem.
Applicable copyright notices and licenses remain in the package distributions.
For a distribution release, generate or include a consolidated third-party
notice bundle that covers MIT, BSD, ISC, Apache-2.0, MPL-2.0 and LGPL packages.
Use `npm ls --omit=dev --all` to review the installed production dependency
tree, then check the license and any bundled notice files for each dependency
included in the release. Review development dependencies too if they are
distributed.

## Dataset and model attribution

### Static alphabet and digit data

- Indian Sign Language static dataset: Prathum Arikeri.
- Source: Kaggle Indian Sign Language dataset.
- Documented source/derived landmark license: CC BY-SA 4.0.
- Digit 0 photographs: Hambir et al., Mendeley Data, DOI
  `10.17632/2tj6c7pzfk.1`, documented CC BY 4.0.
- Provenance and hashes: `public/models/static-provenance.json`.

### ISL500 / ISL-DATA

- Combined temporal word weights and legacy word references use ISL500/ISL-DATA.
- Project documentation identifies research/academic-use-only terms.
- Provenance: `public/models/word-provenance.json` and
  `public/models/temporal-provenance.json`.
- Commercial use requires appropriately licensed replacement recordings or
  written permission.

### INCLUDE / AI4Bharat

- Source: AI4Bharat INCLUDE dataset.
- Project documentation identifies INCLUDE as CC BY 4.0.
- Source provenance is preserved in temporal/model manifests.

### Other data

- ISLRTC re-encode data: retain original ISLRTC/data.gov.in attribution.
- Canonical motion data: current local documentation labels the release CC0;
  source terms should be independently verified before redistribution.

### Detailed model notices

Keep and review `public/models/SIGN-DATA.md`,
`public/models/ATTRIBUTION.md`, `public/mediapipe/SIGNER-MODELS.md`,
and the provenance JSON files before redistribution or commercial use.

## Release review

Before publishing a release:

- Confirm bundled datasets, model weights, avatar assets and MediaPipe assets
  still have documented sources and applicable attribution.
- Preserve upstream copyright and license notices, and include a consolidated
  notice bundle for the dependencies in the release.
- Do not use ISL500/ISL-DATA-derived weights commercially unless their
  restrictions have been resolved through replacement data or written
  permission.

This checklist is not a substitute for checking the current terms of each
source and dependency.
