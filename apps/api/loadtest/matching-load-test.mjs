import { io } from "socket.io-client";

const API_BASE_URL = process.env.LOADTEST_API_URL ?? "http://localhost:4000";
const VIRTUAL_USERS = Number(process.env.LOADTEST_USERS ?? 15);
const RAMP_UP_MS = Number(process.env.LOADTEST_RAMP_MS ?? 3000);
const MODE = process.env.LOADTEST_MODE ?? "TEXT";
const MATCH_TIMEOUT_MS = Number(process.env.LOADTEST_MATCH_TIMEOUT_MS ?? 20000);
const HOLD_MS = Number(process.env.LOADTEST_HOLD_MS ?? 2000);

function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return null;
  const index = Math.min(
    sortedValues.length - 1,
    Math.ceil((p / 100) * sortedValues.length) - 1,
  );
  return sortedValues[Math.max(0, index)];
}

function summarize(label, values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 0) {
    console.log(`${label}: no samples`);
    return;
  }
  const sum = sorted.reduce((total, value) => total + value, 0);
  console.log(
    `${label}: n=${sorted.length} avg=${Math.round(sum / sorted.length)}ms ` +
      `p50=${percentile(sorted, 50)}ms p95=${percentile(sorted, 95)}ms ` +
      `p99=${percentile(sorted, 99)}ms max=${sorted[sorted.length - 1]}ms`,
  );
}

async function createGuestCookie() {
  const response = await fetch(`${API_BASE_URL}/auth/me`);
  const cookies = response.headers.getSetCookie?.() ?? [];
  const guestCookie = cookies.find((cookie) => cookie.startsWith("nc_gid="));
  if (!guestCookie) {
    throw new Error(
      `no guest cookie in response (status ${response.status}) - check guestCreationPerIpLimiter (20/hour) hasn't been exhausted`,
    );
  }
  return guestCookie.split(";")[0];
}

async function runVirtualUser(index, results) {
  const start = Date.now();
  try {
    const cookie = await createGuestCookie();
    const connectStart = Date.now();

    const socket = io(API_BASE_URL, {
      transports: ["websocket"],
      extraHeaders: { Cookie: cookie },
      reconnection: false,
    });

    await new Promise((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", reject);
    });
    results.connectMs.push(Date.now() - connectStart);

    const matchStart = Date.now();
    const matched = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), MATCH_TIMEOUT_MS);
      socket.once("chat:matched", (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
      socket.emit("queue:join", { mode: MODE });
    });

    if (matched) {
      results.matchMs.push(Date.now() - matchStart);
      results.matched += 1;
      await new Promise((resolve) => setTimeout(resolve, HOLD_MS));
      socket.emit("chat:skip", { sessionId: matched.sessionId });
    } else {
      results.timedOut += 1;
    }

    socket.close();
    results.completed += 1;
  } catch (error) {
    results.errors += 1;
    console.error(`virtual user ${index} failed:`, error instanceof Error ? error.message : error);
  } finally {
    results.totalMs.push(Date.now() - start);
  }
}

async function main() {
  console.log(
    `Load test: ${VIRTUAL_USERS} virtual users, mode=${MODE}, ramp-up=${RAMP_UP_MS}ms, ` +
      `target=${API_BASE_URL}`,
  );
  console.log(
    "Note: guest creation is capped at 20/hour per IP - keep LOADTEST_USERS under that " +
      "unless you've restarted the API to clear its in-memory limiter first.",
  );

  const results = {
    connectMs: [],
    matchMs: [],
    totalMs: [],
    matched: 0,
    timedOut: 0,
    errors: 0,
    completed: 0,
  };

  const runs = [];
  for (let i = 0; i < VIRTUAL_USERS; i += 1) {
    const delay = (RAMP_UP_MS / VIRTUAL_USERS) * i;
    runs.push(
      new Promise((resolve) => setTimeout(resolve, delay)).then(() => runVirtualUser(i, results)),
    );
  }
  await Promise.all(runs);

  console.log("\n--- Results ---");
  console.log(`Virtual users:     ${VIRTUAL_USERS}`);
  console.log(`Completed:         ${results.completed}`);
  console.log(`Matched:           ${results.matched}`);
  console.log(`Timed out (no match within ${MATCH_TIMEOUT_MS}ms): ${results.timedOut}`);
  console.log(`Errors:            ${results.errors}`);
  summarize("Connect latency", results.connectMs);
  summarize("Time-to-match", results.matchMs);
  summarize("Total per-user duration", results.totalMs);

  if (results.errors > 0 || results.timedOut > 0) {
    process.exitCode = 1;
  }
}

await main();
