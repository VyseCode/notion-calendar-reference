"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/lib/api-client";
import { Button, Field, Input } from "@/components/ui/primitives";
import { LogoMark } from "@/components/icons";

type Mode = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("demo@daypage.example.test");
  const [password, setPassword] = useState("Demo1234!");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        await api.post("/api/auth/register", { email, name, password });
      } else {
        await api.post("/api/auth/login", { email, password });
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg-rail px-4 py-10">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <LogoMark size={40} />
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">Daypage</h1>
          <p className="max-w-[300px] text-[13px] leading-relaxed text-text-secondary">
            A calm calendar for your days — weeks, focus time, and meeting notes in one quiet place.
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-panel p-5 shadow-[var(--shadow-pop)]" noValidate>
          <div className="flex rounded-lg bg-bg-hover p-1" role="tablist" aria-label="Sign in or create account">
            <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => setMode("login")} className={`flex-1 rounded-md py-1.5 text-[13px] font-medium transition-colors ${mode === "login" ? "bg-bg-panel text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"}`}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => setMode("register")} className={`flex-1 rounded-md py-1.5 text-[13px] font-medium transition-colors ${mode === "register" ? "bg-bg-panel text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"}`}>Create account</button>
          </div>

          {mode === "register" ? (
            <Field label="Name" htmlFor="auth-name">
              <Input id="auth-name" autoComplete="name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
          ) : null}
          <Field label="Email" htmlFor="auth-email">
            <Input id="auth-email" type="email" autoComplete="email" placeholder="you@example.test" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Password" htmlFor="auth-password" hint={mode === "register" ? "At least 8 characters." : undefined}>
            <Input id="auth-password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>

          {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-danger" role="alert">{error}</p> : null}

          <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
            {mode === "register" ? "Create account" : "Log in"}
          </Button>

          {mode === "login" ? (
            <p className="text-center text-xs leading-relaxed text-text-muted">
              Demo account is prefilled — just press Log in. Or switch to Create account to start fresh.
            </p>
          ) : null}
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-text-muted">
          Daypage is a fictional reference app inspired by Notion Calendar. Not affiliated with Notion. All data is invented.
        </p>
      </div>
    </main>
  );
}
