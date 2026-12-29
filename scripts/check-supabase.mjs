const projectUrl = process.env.VITE_SUPABASE_URL?.trim();
const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

async function checkConnection() {
  if (!projectUrl || !publishableKey?.startsWith("sb_publishable_")) {
    throw new Error(
      "Set the Supabase project URL and publishable key in .env.local.",
    );
  }

  const endpoint = new URL("/auth/v1/settings", projectUrl);
  if (endpoint.protocol !== "https:") {
    throw new Error("Use an HTTPS Supabase project URL.");
  }

  const response = await fetch(endpoint, {
    headers: { apikey: publishableKey },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Supabase Auth returned HTTP ${response.status}.`);
  }

  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Supabase Auth did not return a JSON response.");
  }

  console.log("Supabase Auth endpoint accepted the publishable key.");
}

try {
  await checkConnection();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
