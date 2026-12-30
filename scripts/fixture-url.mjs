// Keep browser checks on loopback even when a caller supplies a port.
const port = Number(process.env.APARTS_TEST_PORT ?? 5197);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid local test port");
export const fixtureURL = "http://127.0.0.1:" + port;
