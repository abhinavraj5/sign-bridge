const { test } = require('node:test')
const assert = require('node:assert/strict')
const { loadModule } = require('./load-module.cjs')

const transcription = loadModule('lib/speech-transcription.ts', { Buffer })

function wav(samples = 16_000, sampleRate = 16_000) {
  const bytes = Buffer.alloc(44 + samples * 2)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(sampleRate, 24)
  bytes.writeUInt32LE(sampleRate * 2, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(samples * 2, 40)
  return bytes
}

test('only explicit Kashmiri and Odia choices are accepted', () => {
  for (const language of ['kashmiri', 'odia']) {
    const audio = wav().toString('base64')
    const result = transcription.parseSpeechTranscriptionRequest({ language, audio })
    assert.equal(result.ok, true)
    assert.equal(result.language, language)
    assert.equal(result.audioData, audio)
  }
  assert.equal(transcription.parseSpeechTranscriptionRequest({ language: 'auto', audio: wav().toString('base64') }).ok, false)
  assert.equal(transcription.parseSpeechTranscriptionRequest({ language: 'kashmiri', audio: 'not-base64!' }).ok, false)
})

test('only mono 16 kHz PCM WAV recordings within the length limit are accepted', () => {
  const validAudio = wav().toString('base64')
  const wrongRate = wav(16_000, 48_000).toString('base64')
  const tooLong = wav(16_000 * 32).toString('base64')

  assert.equal(transcription.parseSpeechTranscriptionRequest({ language: 'odia', audio: validAudio }).ok, true)
  assert.equal(transcription.parseSpeechTranscriptionRequest({ language: 'odia', audio: wrongRate }).ok, false)
  assert.equal(transcription.parseSpeechTranscriptionRequest({ language: 'odia', audio: tooLong }).ok, false)
})
