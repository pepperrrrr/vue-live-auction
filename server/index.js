import { WebSocketServer } from 'ws'

const PORT = 8080
const wss = new WebSocketServer({ port: PORT })

const RIVALS = ['Alex', 'Sam', 'Mia', 'Kenji', 'Noor']

function newRound() {
  return {
    item: 'Michael Jordan 1986 Fleer Rookie Card · PSA 10',
    currentBid: 1200,
    highBidder: '—',
    endsAt: Date.now() + 60_000, // 60s rounds
    ended: false,
  }
}

let auction = newRound()

function broadcast(payload) {
  const data = JSON.stringify(payload)
  for (const client of wss.clients) {
    if (client.readyState === 1 /* OPEN */) client.send(data)
  }
}

wss.on('connection', (ws) => {
  // Send the current auction state to the newcomer so they sync immediately.
  ws.send(JSON.stringify({ type: 'state', data: auction }))

  ws.on('message', (raw) => {
    let msg
    try {
      msg = JSON.parse(raw)
    } catch {
      return
    }

    // Heartbeat: reply to the client's ping so it knows the link is alive.
    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }))
      return
    }

    // A bid only counts if the auction is live and it beats the current price.
    if (msg.type === 'bid' && !auction.ended && msg.amount > auction.currentBid) {
      auction.currentBid = msg.amount
      auction.highBidder = 'You'
      broadcast({
        type: 'bid',
        data: auction,
        bid: { bidder: 'You', amount: msg.amount, at: Date.now() },
      })
    }
  })
})

// Simulated rival bidders so the auction feels alive on its own.
setInterval(() => {
  if (auction.ended) return
  if (Math.random() < 0.55) {
    const increment = [50, 100, 150][Math.floor(Math.random() * 3)]
    auction.currentBid += increment
    auction.highBidder = RIVALS[Math.floor(Math.random() * RIVALS.length)]
    broadcast({
      type: 'bid',
      data: auction,
      bid: { bidder: auction.highBidder, amount: auction.currentBid, at: Date.now() },
    })
  }
}, 3000)

// Countdown + round management.
setInterval(() => {
  if (!auction.ended && Date.now() >= auction.endsAt) {
    auction.ended = true
    broadcast({ type: 'ended', data: auction })
    // Reset for a fresh round a few seconds later.
    setTimeout(() => {
      auction = newRound()
      broadcast({ type: 'state', data: auction })
    }, 5000)
  }
}, 500)

console.log(`✅ Auction server running on ws://localhost:${PORT}`)
