"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";

type Profissional = {
  id: string;
  nome: string;
  ativo: boolean;
};

export default function AdminProfissionaisPage() {
  const [items, setItems] = useState<Profissional[]>([]);
  const [loading, setLoading] = useState(true);

  const [novoNome, setNovoNome] = useState("");
  const [editNome, setEditNome] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);

    const { data, error } = await supabase
      .from("Profissional")
      .select("id,nome,ativo")
      .order("nome", { ascending: true });

    if (error) {
      alert(error.message);
      setLoading(false);
      return;
    }

    const list = (data ?? []) as Profissional[];
    setItems(list);

    // inicializa o estado de edição
    const map: Record<string, string> = {};
    for (const p of list) map[p.id] = p.nome ?? "";
    setEditNome(map);

    setLoading(false);
  }

  async function criar() {
    const nome = novoNome.trim();
    if (!nome) return;

    const { error } = await supabase.from("Profissional").insert([{ nome, ativo: true }]);
    if (error) return alert(error.message);

    setNovoNome("");
    load();
  }

  async function guardar(id: string) {
    const nome = (editNome[id] ?? "").trim();
    if (!nome) return;

    const { error } = await supabase.from("Profissional").update({ nome }).eq("id", id);
    if (error) return alert(error.message);

    load();
  }

  async function remover(id: string) {
    const ok = window.confirm("Remover profissional? Isto cancela marcações futuras.");
    if (!ok) return;

    // IMPORTANTE: isto deve disparar o trigger no DB (cancelamento automático)
    const { error } = await supabase.from("Profissional").update({ ativo: false }).eq("id", id);
    if (error) return alert(error.message);

    load();
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <main className="min-h-screen bg-zinc-50 p-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold text-zinc-900">Admin — Profissionais</h1>

        <div className="mt-6 rounded-xl bg-white p-6 shadow">
          <p className="font-semibold">Criar</p>
          <div className="mt-3 flex gap-2">
            <input
              className="w-full rounded-lg border border-zinc-300 p-2"
              placeholder="Nome"
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
            />
            <button
              className="rounded-lg bg-black px-4 py-2 font-semibold text-white hover:opacity-90"
              onClick={criar}
            >
              Criar
            </button>
          </div>
        </div>

        {loading && <p className="mt-4">A carregar…</p>}

        {!loading && (
          <ul className="mt-6 space-y-4">
            {items.map((p) => (
              <li key={p.id} className="rounded-lg bg-white p-4 shadow">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">
                    {p.nome}{" "}
                    <span className="text-xs text-zinc-500">
                      ({p.ativo ? "ativo" : "removido"})
                    </span>
                  </p>

                  {p.ativo && (
                    <button
                      onClick={() => remover(p.id)}
                      className="rounded-lg bg-red-600 px-3 py-1 text-sm text-white hover:opacity-90"
                    >
                      Remover
                    </button>
                  )}
                </div>

                {p.ativo && (
                  <div className="mt-3 flex gap-2">
                    <input
                      className="w-full rounded-lg border border-zinc-300 p-2"
                      value={editNome[p.id] ?? ""}
                      onChange={(e) => setEditNome({ ...editNome, [p.id]: e.target.value })}
                    />
                    <button
                      onClick={() => guardar(p.id)}
                      className="rounded-lg bg-black px-3 py-2 text-sm text-white hover:opacity-90"
                    >
                      Guardar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
