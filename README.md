# Vue Live Auction

A small real-time auction demo built with **Vue 3** and **WebSocket**. Bidders see
each other's bids instantly, a countdown ticks down per round, and — the part I
actually care about — the connection is **resilient**: if the socket drops, the
client notices and reconnects on its own.

I built this because real-time bidding is the kind of feature where the details
matter. When people are spending real money, you can't silently lose a connection
or drop a bid.

![Live auction demo](screenshot.png)

## What it shows

- **Real-time bidding** over WebSocket — bids broadcast to every connected client
- **Heartbeat (ping/pong)** to actively detect a dead connection instead of waiting for the browser to notice
- **Auto-reconnect** with exponential backoff, and state re-sync on reconnect
- **Live latency** readout from the heartbeat round-trip
- Countdown timer, live bid feed, and connection-status indicator
- Vue 3 **Composition API**, all the socket logic isolated in one composable

The interesting code lives in [`src/composables/useAuctionSocket.js`](src/composables/useAuctionSocket.js).

## Run it locally

```bash
npm install
npm start      # runs the WebSocket server + the Vite dev server together
```

Then open the URL Vite prints (usually http://localhost:5173).

> Want to see the reconnect in action? While it's running, stop the server
> (Ctrl-C in the terminal), watch the status flip to **Reconnecting…**, then start
> it again with `npm run server` — the client rejoins automatically.

You can also run the two processes separately:

```bash
npm run server   # WebSocket server on ws://localhost:8080
npm run dev      # Vite dev server
```

## Tech

Vue 3 · Vite · native WebSocket · `ws` (Node) for the demo server.

## Why I built it

I spent a couple of years as the frontend owner of cross-border e-commerce
platforms, including a sports-cards marketplace with a live + offline auction.
This is a stripped-down, shareable version of the reliability patterns I used
there (heartbeat + reconnect), without any of the proprietary code.
