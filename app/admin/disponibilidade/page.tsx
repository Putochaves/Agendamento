"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";

type Profissional = { id: string; nome: string; ativo: boolean };

type Disp = {
  id: string;
  profissional_id: string;
  dia_semana: number;
  hora_inicio: string; // "HH:MM:SS"
  hora_fim: string;    // "HH:MM:SS"
  ativo: boolean;
};

const DIAS = [
  "Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado",
];

function toHHMM(t: string) {
  // "10:00:00" -> "10:00"
  return (t ?? "").slice(0, 5);
}

function toHHMMSS(t: string) {
  // "10:00" -> "10:00:00"
  if (!t) return t;
  return t.length === 5 ? `${t}:00` : t;
}

export default function AdminDisponibilidadePage() {
  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [profId, setProfId] = useState<string>("");

  const [items, setItems] = useState<Disp[]>([]);
  const [loading, setLoading] = useState(true);

  // criar novo
  const [novoDia, setNovoDia] = useState<number>(1);
  const [novoIni, setNovoIni] = useState("09:00");
  const [novoFim, setNovoFim] = useState("18:00");

  // editar
  const [edit, setEdit] = useState<Record<string, { dia: number; ini: string; fim: string }>>({});

  async function loadProfissionais() {
    const { data, error } = await supabase
      .from("Profissional")
      .select("id,nome,ativo")
      .order("nome");

    if (error) return alert(error.message);

    const list = (data ?? []) as Profissional[];
    setProfissionais(list);

    const firstAtivo = list.find((p) => p.ativo)?.id ?? "";
    setProfId((prev) => prev || firstAtivo);
  }

  async function loadDisponibilidade(pid: string) {
    if (!pid) return;
    setLoading(true);

    const { data, error } = await supabase
      .from("DisponibilidadeProfissional")
      .select("id,profissional_id,dia_semana,hora_inicio,hora_fim,ativo")
      .eq("profissional_id", pid)
      .order("dia_semana", { ascending: true })
      .order("hora_inicio", { ascending: true });

    if (error) {
      alert(error.message);
      setLoading(false);
      return;
    }

    const list = (data ?? []) as Disp[];
    setItems(list);

    const m: Record<string, { dia: number; ini: string; fim: string }> = {};
    for (const d of list) {
      m[d.id] = {
        dia: d.dia_semana,
        ini: toHHMM(d.hora_inicio),
        fim: toHHMM(d.hora_fim),
      };
    }
    setEdit(m);

    setLoading(false);
  }

  async function criar() {
    if (!profId) return;

    const payload = {
      profissional_id: profId,
      dia_semana: novoDia,
      hora_inicio: toHHMMSS(novoIni),
      hora_fim: toHHMMSS(novoFim),
      ativo: true,
    };

    const { error } = await supabase.from("DisponibilidadeProfissional").insert([payload]);
    if (error) return alert(error.message);

    loadDisponibilidade(profId);
  }

  async function guardar(id: string) {
    const e = edit[id];
    if (!e) return;

    const { error } = await supabase
      .from("DisponibilidadeProfissional")
      .update({
        dia_semana: e.dia,
        hora_inicio: toHHMMSS(e.ini),
        hora_fim: toHHMMSS(e.fim),
      })
      .eq("id", id);

    if (error) return alert(error.message);

    loadDisponibilidade(profId);
  }

  async function remover(id: string) {
    const ok = window.confirm("Remover esta disponibilidade?");
    if (!ok) return;

    const { error } = await supabase.from("DisponibilidadeProfissional").delete().eq("id", id);
    if (error) return alert(error.message);

    loadDisponibilidade(profId);
  }

  useEffect(() => {
    loadProfissionais();
  }, []);

  useEffect(() => {
    if (profId) loadDisponibilidade(profId);
  }, [profId]);

  const profAtivos = useMemo(() => profissionais.filter((p) => p.ativo), [profissionais]);

  return (
    <main className="min-h-screen bg-zinc-50 p-6">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold">Admin — Disponibilidade</h1>

        <div className="mt-6 rounded-xl bg-white p-6 shadow">
          <label className="block text-sm font-medium">Profissional</label>
          <select
            className="mt-1 w-full rounded-lg border border-zinc-300 p-2"
            value={profId}
            onChange={(e) => setProfId(e.target.value)}
          >
            {profAtivos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6 rounded-xl bg-white p-6 shadow">
          <p className="font-semibold">Adicionar disponibilidade</p>

          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <select
              className="rounded-lg border border-zinc-300 p-2"
              value={novoDia}
              onChange={(e) => setNovoDia(Number(e.target.value))}
            >
              {DIAS.map((d, i) => (
                <option key={i} value={i}>
                  {d}
                </option>
              ))}
            </select>

            <input
              type="time"
              className="rounded-lg border border-zinc-300 p-2"
              value={novoIni}
              onChange={(e) => setNovoIni(e.target.value)}
            />

            <input
              type="time"
              className="rounded-lg border border-zinc-300 p-2"
              value={novoFim}
              onChange={(e) => setNovoFim(e.target.value)}
            />
          </div>

          <button
            onClick={criar}
            className="mt-3 rounded-lg bg-black px-4 py-2 font-semibold text-white hover:opacity-90"
          >
            Criar
          </button>
        </div>

        {loading && <p className="mt-4">A carregar…</p>}

        {!loading && (
          <ul className="mt-6 space-y-4">
            {items.map((d) => (
              <li key={d.id} className="rounded-lg bg-white p-4 shadow">
                <div className="grid gap-2 sm:grid-cols-4 sm:items-center">
                  <select
                    className="rounded border p-2"
                    value={edit[d.id]?.dia ?? d.dia_semana}
                    onChange={(e) =>
                      setEdit({ ...edit, [d.id]: { ...edit[d.id], dia: Number(e.target.value) } })
                    }
                  >
                    {DIAS.map((name, i) => (
                      <option key={i} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="time"
                    className="rounded border p-2"
                    value={edit[d.id]?.ini ?? toHHMM(d.hora_inicio)}
                    onChange={(e) =>
                      setEdit({ ...edit, [d.id]: { ...edit[d.id], ini: e.target.value } })
                    }
                  />

                  <input
                    type="time"
                    className="rounded border p-2"
                    value={edit[d.id]?.fim ?? toHHMM(d.hora_fim)}
                    onChange={(e) =>
                      setEdit({ ...edit, [d.id]: { ...edit[d.id], fim: e.target.value } })
                    }
                  />

                  <div className="flex gap-2">
                    <button
                      onClick={() => guardar(d.id)}
                      className="w-full rounded bg-black px-3 py-2 text-sm text-white"
                    >
                      Guardar
                    </button>
                    <button
                      onClick={() => remover(d.id)}
                      className="w-full rounded bg-red-600 px-3 py-2 text-sm text-white"
                    >
                      Remover
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
