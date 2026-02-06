"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";

type Servico = {
  id: string;
  nome: string;
  duracao_minutos: number;
  slots: number;
  ativo: boolean;
};

export default function AdminServicosPage() {
  const [items, setItems] = useState<Servico[]>([]);
  const [loading, setLoading] = useState(true);

  const [novoNome, setNovoNome] = useState("");
  const [novaDuracao, setNovaDuracao] = useState(45);

  const [edit, setEdit] = useState<Record<string, { nome: string; duracao: number }>>({});

  async function load() {
    setLoading(true);

    const { data, error } = await supabase
      .from("Servico")
      .select("id,nome,duracao_minutos,slots,ativo")
      .order("nome");

    if (error) return alert(error.message);

    const list = (data ?? []) as Servico[];
    setItems(list);

    const m: typeof edit = {};
    list.forEach((s) => (m[s.id] = { nome: s.nome, duracao: s.duracao_minutos }));
    setEdit(m);

    setLoading(false);
  }

  async function criar() {
    if (!novoNome || novaDuracao <= 0) return;

    const slots = novaDuracao / 45;

    const { error } = await supabase.from("Servico").insert([
      {
        nome: novoNome,
        duracao_minutos: novaDuracao,
        slots,
        ativo: true,
      },
    ]);

    if (error) return alert(error.message);

    setNovoNome("");
    setNovaDuracao(45);
    load();
  }

  async function guardar(id: string) {
    const e = edit[id];
    if (!e?.nome || e.duracao <= 0) return;

    const slots = e.duracao / 45;

    const { error } = await supabase
      .from("Servico")
      .update({
        nome: e.nome,
        duracao_minutos: e.duracao,
        slots,
      })
      .eq("id", id);

    if (error) return alert(error.message);
    load();
  }

  async function remover(id: string) {
    const ok = window.confirm("Desativar serviço?");
    if (!ok) return;

    const { error } = await supabase.from("Servico").update({ ativo: false }).eq("id", id);
    if (error) return alert(error.message);

    load();
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <main className="min-h-screen bg-zinc-50 p-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold">Admin — Serviços</h1>

        <div className="mt-6 rounded-xl bg-white p-6 shadow">
          <p className="font-semibold">Criar serviço</p>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <input
              className="col-span-2 rounded-lg border p-2"
              placeholder="Nome"
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
            />

            <select
              className="rounded-lg border p-2"
              value={novaDuracao}
              onChange={(e) => setNovaDuracao(Number(e.target.value))}
            >
              <option value={45}>45 min</option>
              <option value={90}>90 min</option>
              <option value={135}>135 min</option>
            </select>
          </div>

          <button
            onClick={criar}
            className="mt-3 rounded-lg bg-black px-4 py-2 font-semibold text-white"
          >
            Criar
          </button>
        </div>

        {loading && <p className="mt-4">A carregar…</p>}

        {!loading && (
          <ul className="mt-6 space-y-4">
            {items.map((s) => (
              <li key={s.id} className="rounded-lg bg-white p-4 shadow">
                <div className="flex justify-between">
                  <p className="font-semibold">
                    {s.nome} ({s.duracao_minutos} min)
                    {!s.ativo && <span className="ml-2 text-xs">(inativo)</span>}
                  </p>

                  {s.ativo && (
                    <button
                      onClick={() => remover(s.id)}
                      className="rounded bg-red-600 px-2 py-1 text-sm text-white"
                    >
                      Desativar
                    </button>
                  )}
                </div>

                {s.ativo && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <input
                      className="col-span-2 rounded border p-2"
                      value={edit[s.id]?.nome ?? ""}
                      onChange={(e) =>
                        setEdit({ ...edit, [s.id]: { ...edit[s.id], nome: e.target.value } })
                      }
                    />

                    <select
                      className="rounded border p-2"
                      value={edit[s.id]?.duracao ?? 45}
                      onChange={(e) =>
                        setEdit({
                          ...edit,
                          [s.id]: { ...edit[s.id], duracao: Number(e.target.value) },
                        })
                      }
                    >
                      <option value={45}>45 min</option>
                      <option value={90}>90 min</option>
                      <option value={135}>135 min</option>
                    </select>

                    <button
                      onClick={() => guardar(s.id)}
                      className="col-span-3 rounded-lg bg-black px-4 py-2 text-white"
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
