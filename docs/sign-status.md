# Sign recognition — current status

## Implemented

- Static A-Z/0-9 recognition using MediaPipe landmarks and bundled samples.
- Personal static, word and validation data stored on the device.
- Live Words mode using a bundled temporal forest.
- Hand, pose and face tracking with CPU and hands-only fallbacks.
- Confirmation-based Auto Preview for letter, word and number proposals.
- Transcript editing, undo, speech output and sentence-review helpers.
- Training and validation pages for local sample and session collection.

## Current model limitations

- Recognition is experimental and source-domain based.
- It is not a certified ISL interpretation system.
- Physical-camera, signer-independent and cross-device accuracy still need
  real-world validation.
- The shipped temporal forest covers 152 of 164 avatar vocabulary entries.
- The remaining entries require personal recordings or appropriately licensed
  labelled data.
- Source, dataset and model restrictions are documented in
  [SIGN-DATA.md](../public/models/SIGN-DATA.md).

## Validation status

No independent signer session has been completed. The validation tooling refuses
to describe results as independent until at least three unseen, consented ISL
signers have completed the required protocol.

The current checks include unit tests, source-observation evaluation and
browser interaction tests. These checks do not establish physical-camera
accuracy or broad linguistic coverage.

## Run checks

```powershell
npm run coverage:sign -- --check
npm run typecheck
npm test
npm run build
npm run check
```
