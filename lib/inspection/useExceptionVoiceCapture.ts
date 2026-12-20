"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { WebSpeechRecognitionProvider } from "@/lib/inspection/speech/webSpeechProvider";

// Voice capture for the exception-only inspection flow (Sprint 24, Section
// 7). Deliberately different usage pattern from AiNotesAssistant's
// continuous free-form dictation: an exception note is a single short
// utterance ("Two slats are broken near the window"), not a narration, so
// this hook auto-stops after the first transcript chunk rather than
// listening indefinitely -- "transcript appears quickly" beats "keep
// listening until manually stopped" for this use case.
//
// Only one item may record at a time (a single WebSpeechRecognitionProvider
// instance is shared across every item in the flow): starting a new
// recording implicitly stops whichever one was previously active. The flow
// component is responsible for calling stop() on space navigation so
// leaving a space can never leave a stale recording running (Section 7:
// "no accidental recording after leaving the item/space").
export type VoiceCaptureState = {
  activeItemId: string | null;
  isListening: boolean;
  error: string | null;
  supported: boolean;
};

// Browser support never changes during a session, but differs between the
// server render (always "unsupported" -- no window) and the client render.
// useSyncExternalStore is the correct primitive for exactly this ("read an
// external, browser-only value without a hydration mismatch or an
// extra-render setState-in-effect") -- no subscription is actually needed
// since the value is static once read, so `subscribe` is a no-op.
function subscribeNoop() {
  return () => {};
}
function getSupportedSnapshot(): boolean {
  return new WebSpeechRecognitionProvider().isSupported();
}
function getServerSupportedSnapshot(): boolean {
  return false;
}

export function useExceptionVoiceCapture(onTranscript: (itemId: string, transcript: string) => void) {
  const supported = useSyncExternalStore(subscribeNoop, getSupportedSnapshot, getServerSupportedSnapshot);
  const providerRef = useRef<WebSpeechRecognitionProvider | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  });

  const [state, setState] = useState<Omit<VoiceCaptureState, "supported">>({
    activeItemId: null,
    isListening: false,
    error: null,
  });

  useEffect(() => {
    if (!supported) return;
    const provider = new WebSpeechRecognitionProvider();
    providerRef.current = provider;
    return () => provider.stop();
  }, [supported]);

  const stop = useCallback(() => {
    providerRef.current?.stop();
    setState((current) => ({ ...current, isListening: false, activeItemId: null }));
  }, []);

  const start = useCallback(
    (itemId: string) => {
      const provider = providerRef.current;
      if (!supported || !provider) {
        setState((current) => ({
          ...current,
          error: "Voice isn't available in this browser. Type your note instead.",
        }));
        return;
      }

      // Enforce "only one item may actively record at a time" -- starting a
      // new recording always stops whatever was running before.
      provider.stop();

      setState({ activeItemId: itemId, isListening: true, error: null });

      provider.start({
        onTranscript: (transcript) => {
          onTranscriptRef.current(itemId, transcript);
          // Self-terminate after the first utterance -- a note is a short
          // statement, not a continuous narration (Section 7).
          provider.stop();
          setState((current) => (current.activeItemId === itemId ? { ...current, isListening: false } : current));
        },
        onError: () => {
          setState((current) =>
            current.activeItemId === itemId
              ? { ...current, isListening: false, error: "Couldn't hear that. Try again or type your note." }
              : current,
          );
        },
        // Never leave an endless-spinner state, even if the browser ends
        // the session without ever firing onresult (e.g. a silence timeout).
        onEnd: () => {
          setState((current) => (current.activeItemId === itemId ? { ...current, isListening: false } : current));
        },
      });
    },
    [supported],
  );

  return { ...state, supported, start, stop };
}
