import {useEffect, useRef, useState} from "react";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const ERRORS = {
  "not-allowed": "Dale permiso al micrófono para poder dictar",
  "service-not-allowed": "Dale permiso al micrófono para poder dictar",
  "audio-capture": "No se encontró ningún micrófono",
  "network": "El dictado por voz no está disponible en este navegador",
  "no-speech": "No te escuché, probá de nuevo",
};

const UNSUPPORTED = "Este navegador no permite dictar por voz. Probá con Chrome, Edge o Safari";

export function useSpeech(onTranscript) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);
  const callbackRef = useRef(onTranscript);

  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const start = (base) => {
    if (recognitionRef.current) return;
    if (!Recognition) {
      setError(UNSUPPORTED);
      return;
    }

    const prefix = base && !/\s$/.test(base) ? `${base} ` : base;
    const recognition = new Recognition();
    recognition.lang = "es-AR";
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results, (result) => result[0].transcript).join("");
      callbackRef.current(prefix + transcript.trimStart());
    };
    recognition.onerror = (event) => setError(ERRORS[event.error] ?? null);
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setError(null);
    setListening(true);
    recognition.start();
  };

  const stop = () => recognitionRef.current?.stop();

  return {listening, error, start, stop};
}
