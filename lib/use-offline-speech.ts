'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type OfflineSpeechStatus = 'idle' | 'loading' | 'ready' | 'requesting' | 'recording' | 'transcribing' | 'error'
export type OfflineSpeechMode = 'auto' | 'kashmiri' | 'odia'

type WorkerResponse =
  | { type: 'progress'; progress: number | null }
  | { type: 'ready' }
  | { type: 'transcript'; text: string; language: string }
  | { type: 'error'; stage: 'load' | 'transcribe'; message: string }

const SAMPLE_RATE = 16_000
const MAX_RECORDING_MS = 30_000
const GEMINI_LANGUAGES = new Set<OfflineSpeechMode>(['kashmiri', 'odia'])

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected speech processing error occurred.'
}

function microphoneError(error: unknown): string {
  const name = error && typeof error === 'object' && 'name' in error ? String(error.name) : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Microphone access is blocked. Allow it in your browser settings to use voice input.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found. Connect one and try again.'
  }
  return `Could not start voice input: ${errorMessage(error)}`
}

async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const AudioContextConstructor = window.AudioContext
  const OfflineAudioContextConstructor = window.OfflineAudioContext
  if (!AudioContextConstructor || !OfflineAudioContextConstructor) {
    throw new Error('This browser does not support local audio processing. Try a current version of Chrome or Edge.')
  }

  const decoder = new AudioContextConstructor()
  try {
    const decoded = await decoder.decodeAudioData(await blob.arrayBuffer())
    const frames = Math.ceil(decoded.duration * SAMPLE_RATE)
    if (!frames) throw new Error('The recording contained no audio.')

    const resampler = new OfflineAudioContextConstructor(1, frames, SAMPLE_RATE)
    const source = resampler.createBufferSource()
    source.buffer = decoded
    source.connect(resampler.destination)
    source.start()
    return (await resampler.startRendering()).getChannelData(0).slice()
  } finally {
    await decoder.close()
  }
}

function wavBase64(samples: Float32Array): string {
  const bytes = new Uint8Array(44 + samples.length * 2)
  const header = new DataView(bytes.buffer)
  const writeText = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index++) bytes[offset + index] = text.charCodeAt(index)
  }
  writeText(0, 'RIFF')
  header.setUint32(4, bytes.length - 8, true)
  writeText(8, 'WAVE')
  writeText(12, 'fmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true)
  header.setUint16(22, 1, true)
  header.setUint32(24, SAMPLE_RATE, true)
  header.setUint32(28, SAMPLE_RATE * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  writeText(36, 'data')
  header.setUint32(40, samples.length * 2, true)
  for (let index = 0; index < samples.length; index++) {
    const sample = Math.max(-1, Math.min(1, samples[index]))
    header.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
  }

  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)))
  }
  return btoa(chunks.join(''))
}

export function useOfflineSpeech(onTranscript: (text: string, language: string) => void) {
  const [status, setStatus] = useState<OfflineSpeechStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const statusRef = useRef<OfflineSpeechStatus>('idle')
  const onTranscriptRef = useRef(onTranscript)
  const workerRef = useRef<Worker | null>(null)
  const modelReadyRef = useRef(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recordingRequestRef = useRef(0)
  const chunksRef = useRef<Blob[]>([])
  const recordingTimerRef = useRef<number | null>(null)
  const transcriptionAbortRef = useRef<AbortController | null>(null)
  onTranscriptRef.current = onTranscript

  const changeStatus = useCallback((next: OfflineSpeechStatus) => {
    statusRef.current = next
    setStatus(next)
  }, [])

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const clearRecordingTimer = useCallback(() => {
    if (recordingTimerRef.current !== null) {
      window.clearTimeout(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
  }, [])

  const createWorker = useCallback(() => {
    const worker = new Worker(new URL('./offline-speech.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data
      if (message.type === 'progress') {
        setProgress(message.progress)
      } else if (message.type === 'ready') {
        modelReadyRef.current = true
        setError(null)
        changeStatus('ready')
      } else if (message.type === 'transcript') {
        changeStatus('ready')
        const transcript = message.text.trim()
        if (!transcript) {
          setError('No speech was detected. Try speaking clearly and recording again.')
          return
        }
        setError(null)
        onTranscriptRef.current(transcript, message.language)
      } else {
        modelReadyRef.current = message.stage !== 'load'
        setError(message.message)
        changeStatus(message.stage === 'load' ? 'error' : 'ready')
      }
    }
    worker.onerror = (event) => {
      event.preventDefault()
      worker.terminate()
      if (workerRef.current === worker) workerRef.current = null
      modelReadyRef.current = false
      setError(event.message || 'The offline speech worker stopped unexpectedly.')
      changeStatus('error')
    }
    worker.onmessageerror = () => {
      worker.terminate()
      if (workerRef.current === worker) workerRef.current = null
      modelReadyRef.current = false
      setError('The offline speech worker returned an unreadable response. Try again.')
      changeStatus('error')
    }
    workerRef.current = worker
    return worker
  }, [changeStatus])

  const transcribe = useCallback(async (blob: Blob, mode: OfflineSpeechMode) => {
    const requestController = GEMINI_LANGUAGES.has(mode) ? new AbortController() : null
    if (requestController) transcriptionAbortRef.current = requestController
    try {
      const samples = await decodeToMono16k(blob)
      if (requestController?.signal.aborted) return
      if (GEMINI_LANGUAGES.has(mode)) {
        const response = await fetch('/api/transcribe-speech', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: mode, audio: wavBase64(samples) }),
          signal: requestController?.signal,
        })
        const result = await response.json().catch(() => null) as { error?: unknown; transcript?: unknown; language?: unknown } | null
        if (!response.ok) {
          throw new Error(typeof result?.error === 'string' ? result.error : 'Gemini speech transcription failed. Try again.')
        }
        const expectedLanguage = mode === 'kashmiri' ? 'ks' : 'or'
        if (!result || typeof result.transcript !== 'string' || result.language !== expectedLanguage) {
          throw new Error('Gemini speech transcription returned an invalid response.')
        }
        const transcript = result.transcript.trim()
        if (!transcript) throw new Error('No speech was detected. Try recording again.')
        setError(null)
        onTranscriptRef.current(transcript, expectedLanguage)
        changeStatus(modelReadyRef.current ? 'ready' : 'idle')
        return
      }

      const worker = workerRef.current
      if (!worker) throw new Error('The offline speech worker is unavailable. Try loading the model again.')
      worker.postMessage({
        type: 'transcribe',
        samples,
      }, [samples.buffer])
    } catch (reason) {
      if (requestController?.signal.aborted || (reason instanceof Error && reason.name === 'AbortError')) return
      const online = GEMINI_LANGUAGES.has(mode)
      setError(`${online ? 'Could not transcribe with Gemini' : 'Could not process the local recording'}: ${errorMessage(reason)}`)
      changeStatus(modelReadyRef.current ? 'ready' : online ? 'idle' : 'error')
    } finally {
      if (transcriptionAbortRef.current === requestController) transcriptionAbortRef.current = null
    }
  }, [changeStatus])

  const stopRecording = useCallback(() => {
    clearRecordingTimer()
    const recorder = recorderRef.current
    if (!recorder || recorder.state === 'inactive') return
    changeStatus('transcribing')
    recorder.stop()
  }, [changeStatus, clearRecordingTimer])

  const startRecording = useCallback(async (mode: OfflineSpeechMode) => {
    const localHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
    if (!window.isSecureContext && !localHost) {
      setError('Microphone access requires HTTPS or localhost for voice input.')
      changeStatus('ready')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record microphone audio. Try a current version of Chrome or Edge.')
      changeStatus('ready')
      return
    }

    const requestId = ++recordingRequestRef.current
    changeStatus('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (requestId !== recordingRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((candidate) => MediaRecorder.isTypeSupported(candidate))
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        clearRecordingTimer()
        recorder.ondataavailable = null
        recorder.onstop = null
        recorderRef.current = null
        stopStream()
        setError('Microphone recording failed. Check the device and try again.')
        changeStatus('ready')
      }
      recorder.onstop = () => {
        clearRecordingTimer()
        recorderRef.current = null
        stopStream()
        const recording = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        void transcribe(recording, mode)
      }
      recorder.start()
      recorderRef.current = recorder
      setError(null)
      changeStatus('recording')
      recordingTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current === recorder && recorder.state === 'recording') stopRecording()
      }, MAX_RECORDING_MS)
    } catch (reason) {
      if (requestId !== recordingRequestRef.current) return
      stopStream()
      setError(microphoneError(reason))
      changeStatus('ready')
    }
  }, [changeStatus, clearRecordingTimer, stopRecording, stopStream, transcribe])

  const requestModel = useCallback(() => {
    setError(null)
    setProgress(null)
    changeStatus('loading')
    try {
      const worker = workerRef.current ?? createWorker()
      worker.postMessage({ type: 'load' })
    } catch (reason) {
      setError(`Could not start the offline speech model: ${errorMessage(reason)}`)
      changeStatus('error')
    }
  }, [changeStatus, createWorker])

  const cancelRecording = useCallback(() => {
    recordingRequestRef.current++
    clearRecordingTimer()
    const recorder = recorderRef.current
    if (recorder) {
      recorder.ondataavailable = null
      recorder.onerror = null
      recorder.onstop = null
      if (recorder.state !== 'inactive') recorder.stop()
      recorderRef.current = null
    }
    chunksRef.current = []
    stopStream()
    const activeTranscription = transcriptionAbortRef.current
    activeTranscription?.abort()
    transcriptionAbortRef.current = null
    if (statusRef.current === 'recording' || statusRef.current === 'requesting') {
      changeStatus(modelReadyRef.current ? 'ready' : 'idle')
    } else if (statusRef.current === 'transcribing' && activeTranscription) {
      changeStatus(modelReadyRef.current ? 'ready' : 'idle')
    }
  }, [changeStatus, clearRecordingTimer, stopStream])

  const toggle = useCallback((mode: OfflineSpeechMode) => {
    if (statusRef.current === 'recording') {
      stopRecording()
      return
    }
    if (statusRef.current === 'requesting') {
      cancelRecording()
      return
    }
    if (statusRef.current === 'loading' || statusRef.current === 'transcribing') return
    setError(null)
    if (mode === 'auto' && !modelReadyRef.current) {
      requestModel()
      return
    }
    void startRecording(mode)
  }, [cancelRecording, requestModel, startRecording, stopRecording])

  useEffect(() => () => {
    recordingRequestRef.current++
    clearRecordingTimer()
    const recorder = recorderRef.current
    if (recorder) {
      recorder.ondataavailable = null
      recorder.onerror = null
      recorder.onstop = null
      if (recorder.state !== 'inactive') recorder.stop()
    }
    stopStream()
    transcriptionAbortRef.current?.abort()
    workerRef.current?.terminate()
  }, [clearRecordingTimer, stopStream])

  return { status, error, progress, toggle, cancelRecording }
}
