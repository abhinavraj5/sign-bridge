export type GeminiSpeechLanguage = 'kashmiri' | 'odia'

export const MAX_AUDIO_BYTES = 44 + 16_000 * 31 * 2
export const MAX_AUDIO_BASE64_LENGTH = Math.ceil(MAX_AUDIO_BYTES / 3) * 4
export const MAX_SPEECH_BODY_BYTES = MAX_AUDIO_BASE64_LENGTH + 512

export type SpeechTranscriptionRequest =
  | { ok: true; language: GeminiSpeechLanguage; audioData: string }
  | { ok: false; error: string }

export function parseSpeechTranscriptionRequest(value: unknown): SpeechTranscriptionRequest {
  if (!value || typeof value !== 'object') {
    return { ok: false, error: 'Choose Kashmiri or Odia and provide a WAV recording.' }
  }

  const body = value as { language?: unknown; audio?: unknown }
  if (body.language !== 'kashmiri' && body.language !== 'odia') {
    return { ok: false, error: 'Choose Kashmiri or Odia for Gemini transcription.' }
  }
  if (typeof body.audio !== 'string' || body.audio.length > MAX_AUDIO_BASE64_LENGTH) {
    return { ok: false, error: 'The recording is missing or too long. Record up to 30 seconds and try again.' }
  }
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(body.audio)) {
    return { ok: false, error: 'The recording is not valid audio. Try recording again.' }
  }

  const audio = Buffer.from(body.audio, 'base64')
  if (audio.length < 46
    || audio.length > MAX_AUDIO_BYTES
    || audio.toString('base64') !== body.audio
    || audio.toString('ascii', 0, 4) !== 'RIFF'
    || audio.toString('ascii', 8, 12) !== 'WAVE'
    || audio.toString('ascii', 12, 16) !== 'fmt '
    || audio.readUInt32LE(4) !== audio.length - 8
    || audio.readUInt32LE(16) !== 16
    || audio.readUInt16LE(20) !== 1
    || audio.readUInt16LE(22) !== 1
    || audio.readUInt32LE(24) !== 16_000
    || audio.readUInt32LE(28) !== 32_000
    || audio.readUInt16LE(32) !== 2
    || audio.readUInt16LE(34) !== 16
    || audio.toString('ascii', 36, 40) !== 'data'
    || audio.readUInt32LE(40) !== audio.length - 44
    || audio.length % 2 !== 0) {
    return { ok: false, error: 'The recording must be a valid mono 16 kHz WAV. Try recording again.' }
  }

  return { ok: true, language: body.language, audioData: body.audio }
}
