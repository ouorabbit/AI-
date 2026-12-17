export type Reader = (url: string) => Promise<string>

// Shared between the Node server and the single-file web app. No user state, API
// keys or referring URL are sent to the public snapshot repositories.
export async function download(url: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(10_000)
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw Error('Upstream HTTP ' + response.status)
  const limit = 12_000_000
  if (!response.body || Number(response.headers.get('content-length')) > limit) throw Error('Invalid size')
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      throw Error('File too large')
    }
    text += decoder.decode(value, { stream: true })
  }
  return text + decoder.decode()
}
