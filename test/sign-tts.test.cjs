const { test } = require('node:test')
const assert = require('node:assert/strict')
const { loadModule: load } = require('./load-module.cjs')

test('speech voice lists remove duplicate browser voice identifiers', () => {
  const voices = [
    { name: 'Microsoft David', lang: 'en-US', voiceURI: 'Microsoft David - English (United States)', localService: true },
    { name: 'Microsoft David', lang: 'en-US', voiceURI: 'Microsoft David - English (United States)', localService: true },
    { name: 'English India', lang: 'en-IN', voiceURI: 'English India', localService: false },
    { name: 'Hindi India', lang: 'hi-IN', voiceURI: 'Hindi India', localService: true },
  ]
  const tts = load('lib/sign/tts.ts', { window: { speechSynthesis: { getVoices: () => voices } } })

  assert.deepEqual(
    Array.from(tts.speechVoices('en-IN'), (voice) => voice.voiceURI),
    ['Microsoft David - English (United States)', 'English India'],
  )
})
