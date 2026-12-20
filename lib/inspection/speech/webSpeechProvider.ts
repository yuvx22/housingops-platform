import type { SpeechRecognitionProvider, SpeechTranscriptHandlers } from "./types";

// Wraps the browser-native Web Speech API behind the SpeechRecognitionProvider
// interface. This is a behavior-preserving extraction of the recognition
// logic that used to live directly inside
// components/inspections/AiNotesAssistant.tsx -- same continuous/lang/
// interimResults settings, same event wiring -- just isolated so the
// component (and the rest of the app) depends on the interface, not on
// `window.SpeechRecognition` directly.
type SpeechRecognitionResultLike = { transcript: string };
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
};
type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechRecognitionWindow = typeof window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as SpeechRecognitionWindow;
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

export class WebSpeechRecognitionProvider implements SpeechRecognitionProvider {
  readonly id = "web-speech" as const;
  readonly supportsStreaming = false;
  private recognition: SpeechRecognitionLike | null = null;

  isSupported(): boolean {
    return getSpeechRecognitionConstructor() !== null;
  }

  start(handlers: SpeechTranscriptHandlers): void {
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript) handlers.onTranscript(transcript);
    };
    recognition.onerror = () => handlers.onError();
    recognition.onend = () => handlers.onEnd();

    this.recognition = recognition;
    recognition.start();
  }

  stop(): void {
    this.recognition?.stop();
  }
}
