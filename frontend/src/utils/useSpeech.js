import {useEffect, useRef, useState} from "react";

import {localeOf} from "../i18n/i18n.js";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;

const ENGINE_KEY = "dictation-engine";
const MODEL_URL = "/models/vosk-model-small-es-0.3.tar.gz";
const IDLE_MS = 8000;
const FALLBACK_ERRORS = new Set(["network", "service-not-allowed", "language-not-supported"]);

const NATIVE_ERRORS = {
  "not-allowed": "Dale permiso al micrófono para poder dictar",
  "audio-capture": "No se encontró ningún micrófono",
  "no-speech": "No te escuché, probá de nuevo",
};

const DENIED = "Dale permiso al micrófono para poder dictar";
const NO_MICROPHONE = "No se encontró ningún micrófono";
const FAILED = "No se pudo iniciar el dictado por voz";

let modelPromise = null;

const loadModel = () => {
  modelPromise ??= import("vosk-browser")
    .then(({createModel}) => createModel(MODEL_URL))
    .catch((error) => {
      modelPromise = null;
      throw error;
    });
  return modelPromise;
};

const compose = (prefix, committed, partial) => {
  const spoken = [committed, partial].filter(Boolean).join(" ");
  if (!spoken) return prefix;
  return prefix + (prefix ? spoken : spoken.charAt(0).toUpperCase() + spoken.slice(1));
};

const voskError = (error) => {
  if (error?.name === "NotAllowedError" || error?.name === "SecurityError") return DENIED;
  if (error?.name === "NotFoundError") return NO_MICROPHONE;
  return FAILED;
};

function startNative({prefix, onText, onEnd, onError, onFallback}) {
  let replaced = false;
  const recognition = new Recognition();
  recognition.lang = localeOf();
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    const transcript = Array.from(event.results, (result) => result[0].transcript).join("");
    onText(prefix + transcript.trimStart());
  };
  recognition.onerror = (event) => {
    if (FALLBACK_ERRORS.has(event.error)) {
      replaced = true;
      onFallback();
    } else if (event.error !== "aborted") {
      onError(NATIVE_ERRORS[event.error] ?? null);
    }
  };
  recognition.onend = () => {
    if (!replaced) onEnd();
  };

  try {
    recognition.start();
  } catch {
    replaced = true;
    queueMicrotask(onFallback);
  }

  return {
    stop: () => recognition.stop(),
    abort: () => {
      replaced = true;
      recognition.abort();
    },
  };
}

function startVosk({prefix, onText, onReady, onEnd, onError}) {
  let stream = null;
  let source = null;
  let processor = null;
  let recognizer = null;
  let idleTimer = null;
  let stopping = false;
  let finished = false;
  let committed = "";

  const stopMicrophone = () => stream?.getTracks().forEach((track) => track.stop());

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(idleTimer);
    processor?.disconnect();
    source?.disconnect();
    stopMicrophone();
    recognizer?.remove();
    context?.close().catch(() => {});
    onEnd();
  };

  const stop = () => {
    if (stopping || finished) return;
    stopping = true;
    clearTimeout(idleTimer);
    stopMicrophone();
    if (recognizer) {
      recognizer.retrieveFinalResult();
      setTimeout(finish, 800);
    } else {
      finish();
    }
  };

  const touch = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(stop, IDLE_MS);
  };

  let context = null;
  try {
    context = new AudioContextClass();
    context.resume();
  } catch (error) {
    queueMicrotask(() => {
      onError(voskError(error));
      finish();
    });
    return {stop, abort: finish};
  }

  Promise.all([
    loadModel(),
    navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true}}),
  ])
    .then(async ([model, media]) => {
      if (finished || stopping) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = media;
      // Sin esto el contexto puede quedar suspendido: el indicador dice que escucha pero no llega audio
      await context.resume().catch(() => {});
      if (context.state !== "running") throw Object.assign(new Error("AudioContext suspendido"), {name: "SuspendedError"});
      recognizer = new model.KaldiRecognizer(context.sampleRate);
      recognizer.on("partialresult", (message) => {
        if (!message.result.partial) return;
        onText(compose(prefix, committed, message.result.partial));
        touch();
      });
      recognizer.on("result", (message) => {
        const text = message.result.text;
        if (text) committed = committed ? `${committed} ${text}` : text;
        onText(compose(prefix, committed, ""));
        if (text) touch();
      });
      source = context.createMediaStreamSource(stream);
      processor = context.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (event) => recognizer.acceptWaveform(event.inputBuffer);
      source.connect(processor);
      processor.connect(context.destination);
      onReady();
      touch();
    })
    .catch((error) => {
      onError(voskError(error));
      finish();
    });

  return {stop, abort: finish};
}

export function useSpeech(onTranscript) {
  const [phase, setPhase] = useState("idle");
  const [error, setError] = useState(null);
  const activeRef = useRef(null);
  const callbackRef = useRef(onTranscript);

  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => () => activeRef.current?.controller?.abort(), []);

  const start = (base) => {
    if (activeRef.current) return;

    const session = {controller: null};
    const prefix = base && !/\s$/.test(base) ? `${base} ` : base;
    const handlers = {
      prefix,
      onText: (text) => callbackRef.current(text),
      onError: (message) => {
        // Si Vosk falló, se olvida la preferencia para volver a probar el motor nativo la próxima vez
        if (message === FAILED) localStorage.removeItem(ENGINE_KEY);
        setError(message);
      },
      onEnd: () => {
        if (activeRef.current !== session) return;
        activeRef.current = null;
        setPhase("idle");
      },
    };
    const runVosk = () => {
      setPhase("preparing");
      session.controller = startVosk({...handlers, onReady: () => setPhase("listening")});
    };

    activeRef.current = session;
    setError(null);

    if (!Recognition || localStorage.getItem(ENGINE_KEY) === "vosk") {
      runVosk();
      return;
    }

    setPhase("listening");
    session.controller = startNative({
      ...handlers,
      onFallback: () => {
        if (navigator.onLine) localStorage.setItem(ENGINE_KEY, "vosk");
        session.controller?.abort();
        runVosk();
      },
    });
  };

  const stop = () => activeRef.current?.controller?.stop();

  return {listening: phase === "listening", preparing: phase === "preparing", error, start, stop};
}
