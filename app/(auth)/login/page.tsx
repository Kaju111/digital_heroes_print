"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      const user = data.user;

      if (!user) {
        throw new Error("Unable to verify your account.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        throw new Error(
          "Could not verify your account role. Please try again.",
        );
      }

      if (profile?.role === "admin") {
        router.replace("/admin");
      } else {
        router.replace("/dashboard");
      }

      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f3ed] px-5 py-12 text-[#191b18]">
      <div className="w-full max-w-md rounded-3xl border border-black/10 bg-white p-7 shadow-sm sm:p-10">
        <Link href="/" className="text-sm font-bold tracking-tight">
          DH/PRINT
        </Link>

        <p className="mt-10 text-xs font-semibold uppercase tracking-[0.2em] text-[#777d6d]">
          Welcome back
        </p>

        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Sign in to your account.
        </h1>

        <form onSubmit={handleLogin} className="mt-8 space-y-5">
          <label className="block text-sm font-medium">
            Email address
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-black/15 bg-[#fafaf7] px-4 py-3 outline-none focus:border-[#667455]"
              placeholder="you@example.com"
            />
          </label>

          <label className="block text-sm font-medium">
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-black/15 bg-[#fafaf7] px-4 py-3 outline-none focus:border-[#667455]"
              placeholder="Your password"
            />
          </label>

          {message && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#20241f] px-5 py-3.5 text-sm font-medium text-white transition hover:bg-black disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-black/55">
          New here?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#20241f] underline underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
