<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useAuctionSocket } from './composables/useAuctionSocket'

const { status, auction, bids, latencyMs, placeBid } = useAuctionSocket('ws://localhost:8080')

// A ticking clock so the countdown updates every second.
const now = ref(Date.now())
let clock = null
onMounted(() => { clock = setInterval(() => (now.value = Date.now()), 250) })
onUnmounted(() => clearInterval(clock))

const secondsLeft = computed(() => {
  if (!auction.value) return 0
  return Math.max(0, Math.ceil((auction.value.endsAt - now.value) / 1000))
})

const nextBid = computed(() => (auction.value ? auction.value.currentBid + 50 : 0))

const statusLabel = computed(() => ({
  connecting: 'Connecting…',
  open: 'Live',
  reconnecting: 'Reconnecting…',
  closed: 'Disconnected',
}[status.value]))

function formatMoney(n) {
  return '$' + n.toLocaleString('en-US')
}
function formatTime(ts) {
  return new Date(ts).toLocaleTimeString('en-US', { hour12: false })
}
</script>

<template>
  <main class="wrap">
    <header class="top">
      <h1>Live Auction</h1>
      <span class="status" :class="status">
        <i class="dot"></i>{{ statusLabel }}
        <small v-if="status === 'open' && latencyMs != null">· {{ latencyMs }}ms</small>
      </span>
    </header>

    <section v-if="auction" class="card">
      <p class="item">{{ auction.item }}</p>

      <div class="bid-row">
        <div>
          <span class="label">Current bid</span>
          <span class="price">{{ formatMoney(auction.currentBid) }}</span>
          <span class="leader">High bidder: {{ auction.highBidder }}</span>
        </div>
        <div class="timer" :class="{ urgent: secondsLeft <= 10 }">
          <span class="label">Ends in</span>
          <span class="clock">{{ auction.ended ? '—' : secondsLeft + 's' }}</span>
        </div>
      </div>

      <button
        class="bid-btn"
        :disabled="auction.ended || status !== 'open'"
        @click="placeBid(nextBid)"
      >
        {{ auction.ended ? 'Auction ended' : `Bid ${formatMoney(nextBid)}` }}
      </button>

      <div class="feed">
        <span class="label">Live activity</span>
        <transition-group name="pop" tag="ul">
          <li v-for="b in bids" :key="b.at">
            <strong>{{ b.bidder }}</strong> bid {{ formatMoney(b.amount) }}
            <time>{{ formatTime(b.at) }}</time>
          </li>
        </transition-group>
        <p v-if="!bids.length" class="empty">Waiting for bids…</p>
      </div>
    </section>

    <p v-else class="loading">Connecting to the auction…</p>

    <footer class="note">
      Vue 3 · WebSocket · heartbeat + auto-reconnect.
      Try killing the server while it runs — the client detects the dropped link and reconnects on its own.
    </footer>
  </main>
</template>
