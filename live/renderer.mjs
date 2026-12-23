/**
 * A renderer that survives its browser. The watcher runs for hours on one Chromium; if that dies,
 * every later card would fail while the run still looked healthy. A failed draw throws the browser
 * away, and the next card opens a new one.
 *
 * @param {() => Promise<{draw: Function, close: Function}>} create
 */
export function reopening(create) {
  let current = null
  const close = async () => {
    const closing = current
    current = null
    await closing?.close()
  }
  return {
    close,
    draw: async (...args) => {
      current ??= await create()
      try {
        return await current.draw(...args)
      } catch (err) {
        await close().catch((closeErr) => console.warn(`  the old browser did not close cleanly: ${closeErr.message}`))
        throw err
      }
    },
  }
}
