const { chromium, launchOptions, BASE } = require('./browser.cjs')

const fakeOfflineSpeech = () => {
  window.__offlineSpeech = { loads: 0, transcriptions: [], denyMicrophone: false, pendingPermission: false, permissionResolver: null, stoppedTracks: 0 }
  delete window.SpeechRecognition
  delete window.webkitSpeechRecognition

  class FakeWorker {
    constructor() { this.onmessage = null; this.onerror = null; this.onmessageerror = null }
    postMessage(message) {
      if (message.type === 'load') {
        window.__offlineSpeech.loads++
        setTimeout(() => this.onmessage?.({ data: { type: 'ready' } }), 10)
      } else {
        window.__offlineSpeech.transcriptions.push(message.type)
        setTimeout(() => this.onmessage?.({ data: { type: 'transcript', text: 'offline transcript', language: 'hi' } }), 10)
      }
    }
    terminate() {}
  }
  window.Worker = FakeWorker

  class FakeMediaRecorder {
    static isTypeSupported() { return true }
    constructor(stream, options = {}) { this.stream = stream; this.mimeType = options.mimeType || 'audio/webm'; this.state = 'inactive' }
    start() { this.state = 'recording' }
    stop() {
      if (this.state === 'inactive') return
      this.state = 'inactive'
      this.ondataavailable?.({ data: new Blob(['mock audio'], { type: this.mimeType }) })
      this.onstop?.()
    }
  }
  window.MediaRecorder = FakeMediaRecorder

  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () => {
        if (window.__offlineSpeech.denyMicrophone) throw new DOMException('Permission denied', 'NotAllowedError')
        if (window.__offlineSpeech.pendingPermission) {
          return new Promise((resolve) => { window.__offlineSpeech.permissionResolver = resolve })
        }
        return { getTracks: () => [{ stop() { window.__offlineSpeech.stoppedTracks++ } }] }
      },
    },
  })

  window.AudioContext = class {
    async decodeAudioData() { return { duration: 1, sampleRate: 48_000, numberOfChannels: 1 } }
    async close() {}
  }
  window.OfflineAudioContext = class {
    constructor(_channels, length) { this.length = length; this.destination = {} }
    createBufferSource() { return { connect() {}, start() {} } }
    async startRendering() { return { getChannelData: () => new Float32Array(this.length) } }
  }
}

const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`) }

;(async () => {
  const browser = await chromium.launch(launchOptions())
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } })
  await context.addInitScript(fakeOfflineSpeech)
  const page = await context.newPage()
  const cloudRequests = []
  await page.route('**/api/transcribe-speech', async (route) => {
    const request = route.request().postDataJSON()
    cloudRequests.push(request)
    const language = request.language === 'kashmiri' ? 'ks' : 'or'
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ transcript: `${request.language} transcript`, language }),
    })
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${BASE}/?no-speech=1`, { waitUntil: 'networkidle' })
  await page.locator('#try-it').scrollIntoViewIfNeeded()

  const offline = page.locator('.translator-controls .offline-speech')
  const languageSelect = page.locator('.translator-controls .speech-language-select')
  check('offline speech remains available without browser speech support', await offline.isEnabled() && await page.locator('.translator-controls .voice-input:not(.translate-submit)').isDisabled())
  check('automatic language mode is explicitly on-device', await languageSelect.inputValue() === 'auto' && (await languageSelect.getAttribute('title')).includes('not sent online'))
  await page.locator('.translator-controls .speech-language').click()
  check('browser language selector works without browser speech support', (await page.locator('.translator-controls .speech-language').getAttribute('aria-label')).includes('Hindi'))

  await offline.click()
  await page.waitForFunction(() => window.__offlineSpeech.loads === 1 && document.querySelector('.translator-controls .offline-speech')?.textContent?.trim() === 'Record')
  check('manual Gemini fallback for Kashmiri and Odia is disclosed', (await page.textContent('.terminal-footer-live > span[aria-live]')).includes('Kashmiri and Odia use Gemini only when selected.'))
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls .offline-speech')?.textContent?.trim() === 'Stop')
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls input')?.value === 'offline transcript')
  const transcriptions = await page.evaluate(() => window.__offlineSpeech.transcriptions)
  check('offline recording is transcribed and identified as Hindi', transcriptions.length === 1 && transcriptions[0] === 'transcribe' && (await page.textContent('.terminal-footer-live > span[aria-live]')).includes('detected as Hindi'), JSON.stringify(transcriptions))
  check('offline transcript does not auto-submit translation', await page.locator('.translator-controls input').inputValue() === 'offline transcript')
  check('automatic mode never uploads the recording', cloudRequests.length === 0)

  await languageSelect.selectOption('kashmiri')
  check('Gemini fallback clearly warns that audio will be uploaded', (await languageSelect.getAttribute('title')).includes('recording is sent to Gemini'))
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls .offline-speech')?.textContent?.trim() === 'Stop')
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls input')?.value === 'kashmiri transcript')
  const uploaded = cloudRequests[0]
  const wav = uploaded && Buffer.from(uploaded.audio, 'base64')
  check('manual Kashmiri selection sends a WAV to the transcription route', cloudRequests.length === 1 && uploaded.language === 'kashmiri' && Boolean(wav && wav.toString('ascii', 0, 4) === 'RIFF' && wav.toString('ascii', 8, 12) === 'WAVE'))
  check('Gemini transcript is inserted for review without auto-signing', await page.locator('.translator-controls input').inputValue() === 'kashmiri transcript' && (await page.textContent('.terminal-footer-live > span[aria-live]')).includes('Gemini transcription as Kashmiri'))

  await languageSelect.selectOption('odia')
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls .offline-speech')?.textContent?.trim() === 'Stop')
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls input')?.value === 'odia transcript')
  check('manual Odia selection uses the same explicit Gemini path', cloudRequests.length === 2 && cloudRequests[1].language === 'odia' && (await page.textContent('.terminal-footer-live > span[aria-live]')).includes('Gemini transcription as Odia'))

  await languageSelect.selectOption('auto')
  await page.evaluate(() => { window.__offlineSpeech.denyMicrophone = true })
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.terminal-footer-live > span[aria-live]')?.textContent.includes('Microphone access is blocked'))
  check('microphone permission errors are explained', (await page.textContent('.terminal-footer-live > span[aria-live]')).includes('Microphone access is blocked'))

  await page.evaluate(() => {
    window.__offlineSpeech.denyMicrophone = false
    window.__offlineSpeech.pendingPermission = true
  })
  const stoppedTracksBeforeCancel = await page.evaluate(() => window.__offlineSpeech.stoppedTracks)
  await offline.click()
  await page.waitForFunction(() => document.querySelector('.translator-controls .offline-speech')?.textContent?.trim() === 'Waiting…')
  await offline.click()
  await page.evaluate(() => {
    window.__offlineSpeech.pendingPermission = false
    window.__offlineSpeech.permissionResolver({ getTracks: () => [{ stop() { window.__offlineSpeech.stoppedTracks++ } }] })
  })
  await page.waitForTimeout(30)
  const cancelledPermissionState = await page.evaluate(() => ({
    label: document.querySelector('.translator-controls .offline-speech')?.textContent?.trim(),
    stoppedTracks: window.__offlineSpeech.stoppedTracks,
  }))
  check('cancelled microphone permission does not leave a recording active', cancelledPermissionState.label === 'Record' && cancelledPermissionState.stoppedTracks === stoppedTracksBeforeCancel + 1, JSON.stringify(cancelledPermissionState))
  check('no page errors', errors.length === 0, errors.join(' | '))

  await browser.close()
  const failed = results.filter((result) => !result.ok)
  console.log(`\n${results.length - failed.length}/${results.length} passed`)
  process.exit(failed.length ? 1 : 0)
})().catch((error) => { console.error(error); process.exit(2) })
