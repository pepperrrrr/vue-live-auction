import { ref, onUnmounted } from 'vue'

/**
 * Manages the WebSocket connection for the live auction.
 *
 * The interesting part is reliability: a real auction can't silently lose its
 * connection while someone is bidding. So this composable:
 *   1. Sends a periodic `ping` and expects a `pong` (heartbeat).
 *   2. If no `pong` arrives in time, it treats the socket as dead and reconnects.
 *   3. Reconnects with exponential backoff, and re-syncs state on reconnect.
 */
export function useAuctionSocket(url) {
  const status = ref('connecting') // connecting | open | reconnecting | closed
  const auction = ref(null) // { item, currentBid, highBidder, endsAt, ended }
  const bids = ref([]) // recent bid feed
  const latencyMs = ref(null) // round-trip time of the last heartbeat

  const HEARTBEAT_INTERVAL = 5000
  const PONG_TIMEOUT = 3000
  const MAX_BACKOFF = 10000

  let ws = null
  let heartbeatTimer = null
  let pongTimer = null
  let reconnectTimer = null
  let reconnectAttempts = 0
  let manualClose = false
  let lastPingAt = 0

  function connect() {
    status.value = reconnectAttempts === 0 ? 'connecting' : 'reconnecting'
    ws = new WebSocket(url)

    ws.onopen = () => {
      status.value = 'open'
      reconnectAttempts = 0
      startHeartbeat()
    }

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data)

      switch (msg.type) {
        case 'pong':
          latencyMs.value = Date.now() - lastPingAt
          clearTimeout(pongTimer)
          break
        case 'state':
          auction.value = msg.data
          break
        case 'bid':
          auction.value = msg.data
          bids.value = [msg.bid, ...bids.value].slice(0, 8)
          break
        case 'ended':
          auction.value = { ...auction.value, ended: true }
          break
      }
    }

    // Any close that we didn't ask for triggers a reconnect.
    ws.onclose = () => {
      stopHeartbeat()
      if (manualClose) {
        status.value = 'closed'
        return
      }
      scheduleReconnect()
    }

    ws.onerror = () => ws.close()
  }

  function startHeartbeat() {
    stopHeartbeat()
    heartbeatTimer = setInterval(() => {
      if (ws?.readyState !== WebSocket.OPEN) return
      lastPingAt = Date.now()
      ws.send(JSON.stringify({ type: 'ping' }))

      // If the server doesn't answer in time, assume the link is dead.
      pongTimer = setTimeout(() => {
        console.warn('[auction] no pong — reconnecting')
        ws.close()
      }, PONG_TIMEOUT)
    }, HEARTBEAT_INTERVAL)
  }

  function stopHeartbeat() {
    clearInterval(heartbeatTimer)
    clearTimeout(pongTimer)
  }

  function scheduleReconnect() {
    status.value = 'reconnecting'
    reconnectAttempts += 1
    const backoff = Math.min(1000 * 2 ** reconnectAttempts, MAX_BACKOFF)
    reconnectTimer = setTimeout(connect, backoff)
  }

  function placeBid(amount) {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'bid', amount }))
    }
  }

  function close() {
    manualClose = true
    clearTimeout(reconnectTimer)
    stopHeartbeat()
    ws?.close()
  }

  connect()
  onUnmounted(close)

  return { status, auction, bids, latencyMs, placeBid }
}
