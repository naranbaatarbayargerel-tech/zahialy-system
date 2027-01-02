const http = require("http");
const { shouldEmbed, startEmbeddedServices } = require("./embeddedServices");

const PORT = process.env.PORT || 3000;

async function start() {
  if (shouldEmbed()) await startEmbeddedServices();

  // Loaded afterwards so it picks up the embedded services' addresses.
  const app = require("./app");
  const server = http.createServer(app);
  server.setMaxListeners(50);

  server.listen(PORT, () => {
    console.log(`API Gateway ${PORT} порт дээр аслаа.`);
  });
}

start().catch((error) => {
  console.error("[gateway] failed to start:", error);
  process.exit(1);
});
