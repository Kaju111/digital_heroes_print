"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: name.trim(),
          },
        },
      });

      if (error) {
        if (
          error.message.toLowerCase().includes("rate limit") ||
          error.message.toLowerCase().includes("email rate")
        ) {
          throw new Error(
            "Too many confirmation emails have been requested. Please wait before trying again, or use your existing account to sign in.",
          );
        }

        throw error;
      }

      if (data.session) {
        // Signup returned an active session.
        router.replace("/dashboard");
        router.refresh();
        return;
      }

      // Email confirmation is required before signing in.
      router.replace("/login?message=check-email");
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Registration failed. Please try again.",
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
          Customer account
        </p>

        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Create your account.
        </h1>

        <p className="mt-3 text-sm leading-6 text-black/55">
          Save designs, manage orders and review your proofs from one place.
        </p>

        <form onSubmit={handleRegister} className="mt-8 space-y-5">
          <label className="block text-sm font-medium">
            Full name
            <input
              required
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 w-full rounded-xl border border-black/15 bg-[#fafaf7] px-4 py-3 outline-none focus:border-[#667455]"
              placeholder="Your full name"
            />
          </label>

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
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-black/15 bg-[#fafaf7] px-4 py-3 outline-none focus:border-[#667455]"
              placeholder="At least 8 characters"
            />
          </label>

          {message && (
            <p
              role="alert"
              className={`rounded-xl p-3 text-sm leading-6 ${
                isError
                  ? "bg-red-50 text-red-700"
                  : "bg-[#f4f3ed] text-[#20241f]"
              }`}
            >
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#20241f] px-5 py-3.5 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-black/55">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#20241f] underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
