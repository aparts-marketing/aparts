import { useState } from "react";
import { getSupabaseClient } from "../supabase/client";
import { Button } from "../design-system";

export default function PasswordForm({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="mx-auto flex w-full max-w-sm flex-col gap-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const password = String(data.get("password"));
        if (password !== data.get("confirm"))
          return setError("Passwords must match.");
        setBusy(true);
        try {
          const result = await getSupabaseClient()!.auth.updateUser({
            password,
          });
          if (result.error) throw result.error;
          onDone();
        } catch {
          setError(
            "Unable to update password. Check the password policy or request a new link.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="text-xl font-bold">Change password</h1>
      {["password", "confirm"].map((name) => (
        <label key={name}>
          {name === "password" ? "New password" : "Confirm password"}
          <input
            required
            autoComplete="new-password"
            name={name}
            type="password"
            minLength={8}
            className="mt-1 w-full rounded-lg border p-3"
          />
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>
        Save password
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={onDone}>
        Cancel
      </Button>
    </form>
  );
}
