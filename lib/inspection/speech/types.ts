// Speech-recognition abstraction (Sprint 21, Section 12 of the work order).
// The rest of the inspection-intelligence stack (segmentation.ts,
// extraction.ts, engine.ts) only ever consumes plain transcript text -- it
// has no idea whether that text came from the browser's native Web Speech
// API, a future streaming provider, or someone typing. This interface is
// the seam that makes swapping the recognition layer later a
// speech/provider-only change, never an inspection-intelligence rewrite.
//
// Deliberately NOT implemented against a paid provider this sprint (Section
// 12: "make the speech layer replaceable", not "replace it") -- only the
// existing browser-native recognition, wrapped behind this interface.
export type SpeechTranscriptHandlers = {
  onTranscript: (transcript: string) => void;
  onError: () => void;
  onEnd: () => void;
};

export interface SpeechRecognitionProvider {
  readonly id: string;
  // Whether this provider streams partial results as the speaker talks
  // (Section 12 calls for this eventually) or only ever delivers finalized
  // utterances. The current browser-native wrapper is batch-per-utterance.
  readonly supportsStreaming: boolean;
  isSupported(): boolean;
  start(handlers: SpeechTranscriptHandlers): void;
  stop(): void;
}
