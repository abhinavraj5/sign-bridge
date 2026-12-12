import { env, pipeline, Tensor } from '@huggingface/transformers'

const MODEL_ID = 'onnx-community/whisper-tiny'

type WorkerRequest =
  | { type: 'load' }
  | { type: 'transcribe'; samples: Float32Array }

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null
  postMessage: (message: unknown) => void
}

const scope = self as unknown as WorkerScope
let transcriberPromise: ReturnType<typeof createTranscriber> | null = null

function createTranscriber() {
  env.useBrowserCache = true
  env.useWasmCache = true
  return pipeline('automatic-speech-recognition', MODEL_ID, {
    dtype: 'q8',
    progress_callback: (info) => {
      if (info.status === 'progress_total') {
        scope.postMessage({ type: 'progress', progress: Math.round(info.progress) })
      } else if (info.status === 'initiate' || info.status === 'download') {
        scope.postMessage({ type: 'progress', progress: null })
      }
    },
  })
}

async function detectLanguage(
  transcriber: Awaited<ReturnType<typeof createTranscriber>>,
  samples: Float32Array,
): Promise<string> {
  const features = await transcriber.processor(samples)
  const generationConfig = transcriber.model.generation_config
  if (!generationConfig) throw new Error('Whisper could not initialize language detection.')
  const decoderStartTokenId = generationConfig.decoder_start_token_id
  if (typeof decoderStartTokenId !== 'number') throw new Error('Whisper could not initialize language detection.')

  const prediction = await transcriber.model.generate({
    inputs: features.input_features,
    decoder_input_ids: new Tensor('int64', BigInt64Array.from([BigInt(decoderStartTokenId)]), [1, 1]),
    max_new_tokens: 1,
    do_sample: false,
    language: null,
    task: null,
  })
  if (!(prediction instanceof Tensor)) throw new Error('Whisper returned an invalid language prediction.')
  const generatedTokens = prediction.tolist()
  const languageTokenId = Number(Array.isArray(generatedTokens[0]) ? generatedTokens[0][1] : undefined)
  const languageTokenMap = 'lang_to_id' in generationConfig ? generationConfig.lang_to_id : null
  if (!languageTokenMap || typeof languageTokenMap !== 'object') {
    throw new Error('Whisper could not load its supported language list.')
  }
  const languageToken = Object.entries(languageTokenMap)
    .find(([, tokenId]) => Number(tokenId) === languageTokenId)?.[0]
  const languageCode = languageToken?.match(/^<\|([a-z]+)\|>$/)?.[1]
  if (!languageCode) throw new Error('Whisper could not identify the spoken language.')
  return languageCode
}

async function getTranscriber() {
  if (!transcriberPromise) transcriberPromise = createTranscriber()
  try {
    return await transcriberPromise
  } catch (error) {
    transcriberPromise = null
    throw error
  }
}

scope.onmessage = async (event) => {
  const request = event.data
  try {
    if (request.type === 'load') {
      await getTranscriber()
      scope.postMessage({ type: 'ready' })
      return
    }

    const transcriber = await getTranscriber()
    const language = await detectLanguage(transcriber, request.samples)
    const result = await transcriber(request.samples, {
      language,
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    })
    scope.postMessage({ type: 'transcript', text: result.text, language })
  } catch (error) {
    scope.postMessage({
      type: 'error',
      stage: request.type === 'load' ? 'load' : 'transcribe',
      message: error instanceof Error ? error.message : 'The offline speech model failed unexpectedly.',
    })
  }
}
