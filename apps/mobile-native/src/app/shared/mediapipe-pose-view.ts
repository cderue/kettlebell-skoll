// Platform-specific implementation lives in mediapipe-pose-view.android.ts /
// mediapipe-pose-view.ios.ts. NativeScript's webpack build resolves those
// files first at bundle time; this barrel only exists so plain `tsc` (used by
// `npm run typecheck`) can resolve the import without a platform suffix.
export * from './mediapipe-pose-view.android';
