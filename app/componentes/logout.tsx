"use client";

import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";

export default function LogoutButton({
  redirectTo = "/login",
  className = "rounded-2xl border border-zinc-200 bg-white px-4 py-2 font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition",
  children = "Sair",
}: {
  redirectTo?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();

  async function logout() {
    await supabase.auth.signOut();
    router.replace(redirectTo);
  }

  return (
    <button type="button" onClick={logout} className={className}>
      {children}
    </button>
  );
}