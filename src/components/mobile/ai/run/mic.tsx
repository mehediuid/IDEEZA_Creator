"use client";

// The mic beside a field (a question's "Something else…", Ask for a change): what is said is added to the words.
import * as React from "react";
import { Mic01Icon, StopIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { IconButton } from "@/components/ideeza";
import { useVoiceInput } from "@/lib/voice/use-voice-input";

export function MicButton({ onWords, label = "Say it" }: { onWords: (text: string) => void; label?: string }) {
  const voice = useVoiceInput({ onFinal: onWords });
  if (!voice.supported) return null;
  const listening = voice.status === "listening";
  return (
    <IconButton
      hierarchy="ghost"
      size="xl"
      aria-label={listening ? "Stop listening" : label}
      aria-pressed={listening}
      icon={<Icon icon={listening ? StopIcon : Mic01Icon} size={22} />}
      className={listening ? "text-text-brand" : undefined}
      onClick={() => (listening ? voice.stop() : voice.start())}
    />
  );
}
