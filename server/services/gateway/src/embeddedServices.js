const http = require("node:http");

// Runs every service inside the gateway process (RUN_ALL_SERVICES=true).
// Separate Render services can only reach each other through Render's public
// edge, which puts them to sleep and blocks the gateway as a robot. Here they
// talk over the loopback interface instead. Each service keeps its own folder
// and still runs on its own when this is off, as in docker-compose.
const SERVICES = [
  { key: "AUTH", load: () => ({ app: require("../../auth-service/src/app") }) },
  { key: "LOUNGE", load: () => ({ app: require("../../lounge-service/src/app") }) },
  {
    key: "RESERVATION",
    load: () => ({
      app: require("../../reservation-service/src/app"),
      onReady: require("../../reservation-service/src/jobs/reservationExpire.job").startReservationExpireJob,
    }),
  },
  {
    key: "PAYMENT",
    load: () => ({
      app: require("../../payment-service/src/app"),
      onReady: require("../../payment-service/src/jobs/subscriptionExpire.job").startSubscriptionExpireJob,
    }),
  },
  {
    key: "NOTIFICATION",
    load: () => ({
      app: require("../../notification-service/src/app"),
      onServer: require("../../notification-service/src/socket").initSocket,
    }),
  },
];

const shouldEmbed = () => process.env.RUN_ALL_SERVICES === "true";

// Must finish before config/serviceUrls or any service is loaded: they read
// these addresses once, when required.
async function startEmbeddedServices() {
  // Refuse to start half configured; Render then keeps the previous version live.
  const missing = ["DATABASE_URL", "JWT_SECRET"].filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`RUN_ALL_SERVICES needs ${missing.join(", ")}`);

  const running = [];
  for (const { key, load } of SERVICES) {
    const server = http.createServer();
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    process.env[`${key}_SERVICE_URL`] = `http://127.0.0.1:${server.address().port}`;
    running.push({ server, load });
  }

  for (const service of running) {
    const { app, onServer, onReady } = service.load();
    service.server.on("request", app);
    onServer?.(service.server);
    onReady?.();
  }
  console.log(`[gateway] ${running.length} services are running inside the gateway.`);
}

module.exports = { shouldEmbed, startEmbeddedServices };
