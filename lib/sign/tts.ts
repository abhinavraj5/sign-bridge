export type SpeechLanguage = 'en-IN' | 'hi-IN'

export function speechVoices(language: SpeechLanguage) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  const unique = new Map<string, SpeechSynthesisVoice>()
  for (const voice of window.speechSynthesis.getVoices()) {
    if (!voice.lang.toLowerCase().startsWith(language.slice(0, 2))) continue
    const id = voice.voiceURI || `${voice.name}\u0000${voice.lang}\u0000${voice.localService}`
    if (!unique.has(id)) unique.set(id, voice)
  }
  return [...unique.values()].sort((a, b) =>
    Number(b.localService) - Number(a.localService) || Number(b.lang === language) - Number(a.lang === language))
}

export function speakText(text: string, language: SpeechLanguage, voice: SpeechSynthesisVoice | undefined, onState: (state: 'speaking' | 'idle' | 'error') => void) {
  const speech = window.speechSynthesis
  speech.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = language
  if (voice) utterance.voice = voice
  let cancelled = false
  utterance.onstart = () => { if (!cancelled) onState('speaking') }
  utterance.onend = () => { if (!cancelled) onState('idle') }
  utterance.onerror = () => { if (!cancelled) onState('error') }
  speech.speak(utterance)
  return () => { cancelled = true; speech.cancel() }
}
