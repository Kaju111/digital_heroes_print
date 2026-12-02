"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AuthNav() {
  const router = useRouter();
  const [user, setUser] = useState<{
    id: string;
    email?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    setSigningOut(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      setSigningOut(false);
      return;
    }

    setUser(null);
    router.push("/");
    router.refresh();
  }

  const buttonClass =
    "flex items-center gap-2 rounded-full bg-[#20241f] px-5 py-3 text-sm font-medium text-white transition hover:bg-black";

  if (loading) {
    return <span className="h-11 w-24 rounded-full bg-black/5" />;
  }

  if (!user) {
    return (
      <Link href="/login" className={buttonClass}>
        Sign in <ArrowUpRight size={16} />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link href="/dashboard" className={buttonClass}>
        Dashboard <ArrowUpRight size={16} />
      </Link>

      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="flex items-center gap-2 rounded-full border border-black/15 px-4 py-3 text-sm font-medium transition hover:bg-black/5 disabled:opacity-60"
      >
        <LogOut size={16} />
        {signingOut ? "Signing out..." : "Sign out"}
      </button>
    </div>
  );
}
