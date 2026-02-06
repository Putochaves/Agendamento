"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { useRouter } from "next/navigation";

type Role = "admin" | "user" | string;

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function redirectByRole(userId: string) {
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .single();

    if (error) {
      // fallback seguro: não mandar para /admin
      router.push("/");
      return;
    }

    const role: Role = data?.role ?? "user";
    router.push(role === "admin" ? "/admin" : "/");
  }

  useEffect(() => {
    // se já estiver logado, redireciona consoante a role
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user) await redirectByRole(data.user.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function submit() {
    setMsg(null);

    if (!email.trim() || !password.trim()) {
      setMsg("Preenche email e password.");
      return;
    }

    setLoading(true);

    if (mode === "login") {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      setLoading(false);

      if (error) {
        setMsg(error.message);
        return;
      }

      const userId = data.user?.id;
      if (!userId) {
        router.push("/");
        return;
      }

      await redirectByRole(userId);
      return;
    }

    // signup
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (error) {
      setMsg(error.message);
      return;
    }

    setMsg("Conta criada. Se ativaste confirmação por email, verifica a caixa de entrada.");
    setMode("login");
  }

  return (
    <main className="min-h-screen bg-[#fbfbfd] flex items-center justify-center px-6">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)] ring-1 ring-black/5">
        <p className="text-xs font-semibold tracking-widest text-zinc-500">
          VIVA BEAUTY
        </p>

        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900">
          {mode === "login" ? "Login" : "Criar conta"}
        </h1>

        <p className="mt-1 text-sm text-zinc-600">
          {mode === "login"
            ? "Entrar para aceder ao painel."
            : "Criar conta para continuar."}
        </p>

        <div className="mt-5 space-y-3">
          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Email
            </label>
            <input
              className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ex: email@dominio.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Password
            </label>
            <input
              type="password"
              className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </div>

          <button
            onClick={submit}
            disabled={loading}
            className="w-full rounded-2xl bg-zinc-900 px-4 py-3 font-semibold text-white hover:opacity-95 active:scale-[0.99] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading
              ? "A processar..."
              : mode === "login"
                ? "Entrar"
                : "Criar conta"}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setMsg(null);
              setMode((m) => (m === "login" ? "signup" : "login"));
            }}
            className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mode === "login" ? "Criar conta" : "Já tenho conta"}
          </button>

          {msg && <p className="text-sm font-semibold text-zinc-800">{msg}</p>}
        </div>
      </div>
    </main>
  );
}

