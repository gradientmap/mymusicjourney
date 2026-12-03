// JSONP: load an API response as a <script> tag instead of fetch().
// Deezer sends no CORS headers, so fetch() is blocked in the browser; JSONP is
// the route Deezer documents for browser apps. iTunes Search supports it too.

export class JsonpError extends Error {
  constructor(
    message: string,
    readonly kind: 'timeout' | 'network' | 'api',
  ) {
    super(message)
    this.name = 'JsonpError'
  }
}

interface JsonpOptions {
  /** Give up after this many milliseconds. */
  timeoutMs?: number
  /** Name of the query parameter that carries the callback name. */
  callbackParam?: string
}

let counter = 0
type CallbackHost = Record<string, ((data: unknown) => void) | undefined>

export function jsonp<T>(url: string, { timeoutMs = 8000, callbackParam = 'callback' }: JsonpOptions = {}): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const host = window as unknown as CallbackHost
    const name = `__jsonp_${Date.now().toString(36)}_${(counter++).toString(36)}`
    const script = document.createElement('script')
    let settled = false

    const finish = () => {
      settled = true
      window.clearTimeout(timer)
      script.remove()
      // A response can still arrive after a timeout. Leave a no-op that removes
      // itself, so a late script doesn't throw "callback is not defined".
      host[name] = () => {
        delete host[name]
      }
      // If nothing ever arrives, tidy up anyway after a while.
      window.setTimeout(() => delete host[name], 60_000)
    }

    host[name] = (data: unknown) => {
      if (settled) return
      finish()
      delete host[name]
      if (data && typeof data === 'object' && 'error' in data && (data as { error: unknown }).error) {
        const err = (data as { error: { message?: string } }).error
        reject(new JsonpError(err.message ?? 'The service returned an error', 'api'))
        return
      }
      resolve(data as T)
    }

    const timer = window.setTimeout(() => {
      if (settled) return
      finish()
      reject(new JsonpError('The request timed out', 'timeout'))
    }, timeoutMs)

    script.onerror = () => {
      if (settled) return
      finish()
      reject(new JsonpError(navigator.onLine ? 'The request failed' : 'You are offline', 'network'))
    }

    const sep = url.includes('?') ? '&' : '?'
    script.src = `${url}${sep}${callbackParam}=${name}`
    script.async = true
    document.head.appendChild(script)
  })
}
