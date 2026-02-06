"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";

type Profissional = { id: string; nome: string; ativo: boolean | null };
type Servico = { id: string; nome: string; duracao_minutos: number; slots: number; ativo: boolean };

type AgendamentoRow = {
  id: string;
  profissional_id: string | null;
  servico_id: string | null;
  data: string | null; // Supabase retorna date como string
  hora_inicio: string | null; // "HH:MM:SS" ou "HH:MM"
  hora_fim: string | null;
  cliente_nome: string | null;
  cliente_contacto: string | null;
  status: string | null; // 'ativo' | 'cancelado' | null
};

type Profile = { id: string; role: string | null; nome?: string | null };

const SLOT_MIN = 45;
const DAY_START = "08:00";
const DAY_END = "20:00";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toISODate(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function addDaysISO(iso: string, delta: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return toISODate(d);
}

function formatPtLong(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("pt-PT", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function hhmmToMin(t: string) {
  const [hh, mm] = t.split(":").map(Number);
  return hh * 60 + mm;
}

function minToHHMM(min: number) {
  const hh = Math.floor(min / 60);
  const mm = min % 60;
  return `${pad2(hh)}:${pad2(mm)}`;
}

function normalizeHHMM(t: string | null) {
  if (!t) return null;
  // aceita "HH:MM:SS" e "HH:MM"
  return t.slice(0, 5);
}

function isActiveStatus(status: string | null) {
  return status !== "cancelado"; // null => ativo (como pediste)
}

export default function AdminPage() {
  const router = useRouter();

  const [dayISO, setDayISO] = useState(() => toISODate(new Date()));
  const [loading, setLoading] = useState(true);

  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [profissionalId, setProfissionalId] = useState<string>("");

  const [agendamentos, setAgendamentos] = useState<AgendamentoRow[]>([]);

  // Perfil
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [meEmail, setMeEmail] = useState<string | null>(null);
  const [meProfile, setMeProfile] = useState<Profile | null>(null);

  // Criar marcação
  const [createOpen, setCreateOpen] = useState(false);
  const [createHora, setCreateHora] = useState<string>("");
  const [cServicoId, setCServicoId] = useState<string>("");
  const [cNome, setCNome] = useState("");
  const [cContacto, setCContacto] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const slots = useMemo(() => {
    const start = hhmmToMin(DAY_START);
    const end = hhmmToMin(DAY_END);
    const out: string[] = [];
    for (let m = start; m <= end - SLOT_MIN; m += SLOT_MIN) out.push(minToHHMM(m));
    return out;
  }, []);

  const servicoById = useMemo(() => {
    const m = new Map<string, Servico>();
    for (const s of servicos) m.set(s.id, s);
    return m;
  }, [servicos]);

  const bookedByHora = useMemo(() => {
    // slot ocupado se existir agendamento com servico_id e status != cancelado
    const m = new Map<string, AgendamentoRow>();
    for (const a of agendamentos) {
      const hora = normalizeHHMM(a.hora_inicio);
      if (!hora) continue;
      if (!a.servico_id) continue; // "sem serviço" => não conta
      if (!isActiveStatus(a.status)) continue;
      m.set(hora, a);
    }
    return m;
  }, [agendamentos]);

  async function loadSessionAndProfile() {
    const { data } = await supabase.auth.getUser();
    const user = data.user;

    if (!user) {
      router.replace("/login");
      return;
    }

    setMeEmail(user.email ?? null);

    const { data: p } = await supabase
      .from("profiles")
      .select("id, role, nome")
      .eq("id", user.id)
      .single();

    if (p) setMeProfile(p as Profile);
  }

  async function loadBase() {
    // profissionais
    const { data: profs } = await supabase
      .from("Profissional")
      .select("id,nome,ativo")
      .order("nome", { ascending: true });

    setProfissionais((profs as Profissional[]) ?? []);

    // serviços ativos
    const { data: servs } = await supabase
      .from("Servico")
      .select("id,nome,duracao_minutos,slots,ativo")
      .eq("ativo", true)
      .order("nome", { ascending: true });

    setServicos((servs as Servico[]) ?? []);

    // default: primeiro profissional
    if (profs && profs.length > 0) setProfissionalId((profs[0] as Profissional).id);
  }

  async function loadAgendamentos() {
    if (!profissionalId) {
      setAgendamentos([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from("Agendamento")
      .select("id,profissional_id,servico_id,data,hora_inicio,hora_fim,cliente_nome,cliente_contacto,status")
      .eq("profissional_id", profissionalId)
      .eq("data", dayISO)
      .order("hora_inicio", { ascending: true });

    if (!error && data) setAgendamentos(data as AgendamentoRow[]);
    else setAgendamentos([]);

    setLoading(false);
  }

  async function deleteBooking(id: string) {
    const ok = window.confirm("Cancelar esta marcação?");
    if (!ok) return;

    // melhor que apagar: marcar como cancelado (tens constraint para isso)
    await supabase.from("Agendamento").update({ status: "cancelado" }).eq("id", id);
    await loadAgendamentos();
  }

  function openCreate(hora: string) {
    setMsg(null);
    setCreateHora(hora);
    setCServicoId("");
    setCNome("");
    setCContacto("");
    setCreateOpen(true);
  }

  async function createBooking() {
    setMsg(null);

    if (!profissionalId) {
      setMsg("Seleciona um profissional.");
      return;
    }
    if (!createHora) return;
    if (!cServicoId) {
      setMsg("Seleciona um serviço.");
      return;
    }
    if (!cNome.trim() || !cContacto.trim()) {
      setMsg("Preenche Nome e Contacto.");
      return;
    }

    const serv = servicoById.get(cServicoId);
    if (!serv) {
      setMsg("Serviço inválido.");
      return;
    }

    // impedir duplicado no slot (UI + check simples)
    if (bookedByHora.has(createHora)) {
      setMsg("Esse slot já está marcado.");
      return;
    }

    const inicioMin = hhmmToMin(createHora);
    const fimMin = inicioMin + serv.duracao_minutos;
    const hora_fim = minToHHMM(fimMin);

    setSubmitting(true);

    const { error } = await supabase.from("Agendamento").insert({
      profissional_id: profissionalId,
      servico_id: cServicoId,
      data: dayISO,
      hora_inicio: createHora,
      hora_fim,
      cliente_nome: cNome.trim(),
      cliente_contacto: cContacto.trim(),
      status: "ativo",
    });

    setSubmitting(false);

    if (error) {
      setMsg(error.message);
      return;
    }

    setCreateOpen(false);
    await loadAgendamentos();
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  useEffect(() => {
    loadSessionAndProfile();
    loadBase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadAgendamentos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dayISO, profissionalId]);

  return (
    <main className="min-h-screen bg-[#fbfbfd] px-6 py-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-zinc-500">ADMIN</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900">
              Agenda do dia
            </h1>
            <p className="mt-1 text-sm text-zinc-600 capitalize">{formatPtLong(dayISO)}</p>
          </div>

          {/* Perfil */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition"
            >
              Perfil
            </button>

            {profileOpen && (
              <div
                className="absolute right-0 mt-2 w-56 rounded-2xl bg-white shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)] ring-1 ring-black/5 overflow-hidden"
                onMouseLeave={() => setProfileOpen(false)}
              >
                <button
                  type="button"
                  className="w-full text-left px-4 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
                  onClick={() => {
                    setProfileOpen(false);
                    setProfileModal(true);
                  }}
                >
                  Ver perfil
                </button>
                <button
                  type="button"
                  className="w-full text-left px-4 py-3 text-sm font-semibold text-red-700 hover:bg-zinc-50"
                  onClick={logout}
                >
                  Sair
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Controlo dia + profissional */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition"
            onClick={() => setDayISO((d) => addDaysISO(d, -1))}
          >
            Ontem
          </button>
          <button
            className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition"
            onClick={() => setDayISO(toISODate(new Date()))}
          >
            Hoje
          </button>
          <button
            className="rounded-2xl border border-zinc-200 bg-white px-4 py-2 font-semibold text-zinc-900 hover:bg-zinc-50 active:scale-[0.99] transition"
            onClick={() => setDayISO((d) => addDaysISO(d, +1))}
          >
            Amanhã
          </button>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-sm font-semibold text-zinc-700">Profissional:</span>
            <select
              value={profissionalId}
              onChange={(e) => setProfissionalId(e.target.value)}
              className="rounded-2xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition"
            >
              {profissionais.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid slots */}
        <div className="mt-6 rounded-3xl bg-white shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)] ring-1 ring-black/5 overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-100">
            <div className="grid grid-cols-3 gap-4 text-xs font-semibold tracking-widest text-zinc-500">
              <div>HORA</div>
              <div className="col-span-2">MARCAÇÃO</div>
            </div>
          </div>

          <div className="px-6 py-6">
            {loading && <p className="text-sm text-zinc-600">A carregar…</p>}

            {!loading && (
              <div className="space-y-2">
                {slots.map((hora) => {
                  const a = bookedByHora.get(hora);
                  const booked = Boolean(a);

                  const servNome =
                    booked && a?.servico_id ? servicoById.get(a.servico_id)?.nome ?? "Serviço" : null;

                  return (
                    <div
                      key={hora}
                      className={`grid grid-cols-3 gap-4 items-stretch rounded-2xl border transition ${
                        booked
                          ? "border-emerald-200 bg-emerald-50"
                          : "border-zinc-200 bg-white hover:bg-zinc-50"
                      }`}
                    >
                      <div className="flex items-center justify-center px-3 py-3 font-bold text-zinc-900">
                        {hora}
                      </div>

                      <div className="col-span-2 flex items-center justify-between gap-4 px-4 py-3">
                        {booked ? (
                          <>
                            <div>
                              <p className="font-semibold text-zinc-900">
                                {servNome} — {a?.cliente_nome ?? "—"}
                              </p>
                              <p className="text-sm text-zinc-600">{a?.cliente_contacto ?? "—"}</p>
                            </div>

                            <button
                              onClick={() => deleteBooking(a!.id)}
                              className="rounded-2xl bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="text-sm text-zinc-500">—</div>
                            <button
                              onClick={() => openCreate(hora)}
                              className="rounded-2xl bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:opacity-95"
                            >
                              Marcar
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Perfil */}
      {profileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-6">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)] ring-1 ring-black/5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold tracking-widest text-zinc-500">PERFIL</p>
                <h2 className="mt-2 text-xl font-extrabold tracking-tight text-zinc-900">A tua conta</h2>
              </div>
              <button
                onClick={() => setProfileModal(false)}
                className="rounded-2xl border border-zinc-200 bg-white px-3 py-1 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
              >
                Fechar
              </button>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <div className="rounded-2xl border border-zinc-200 p-3">
                <p className="text-xs font-semibold tracking-widest text-zinc-500">EMAIL</p>
                <p className="mt-1 font-semibold text-zinc-900">{meEmail ?? "—"}</p>
              </div>
              <div className="rounded-2xl border border-zinc-200 p-3">
                <p className="text-xs font-semibold tracking-widest text-zinc-500">ROLE</p>
                <p className="mt-1 font-semibold text-zinc-900">{meProfile?.role ?? "—"}</p>
              </div>
              {meProfile?.nome ? (
                <div className="rounded-2xl border border-zinc-200 p-3">
                  <p className="text-xs font-semibold tracking-widest text-zinc-500">NOME</p>
                  <p className="mt-1 font-semibold text-zinc-900">{meProfile.nome}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar marcação */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-6">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)] ring-1 ring-black/5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold tracking-widest text-zinc-500">NOVA MARCAÇÃO</p>
                <h2 className="mt-2 text-xl font-extrabold tracking-tight text-zinc-900">
                  {formatPtLong(dayISO)} · {createHora}
                </h2>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                disabled={submitting}
                className="rounded-2xl border border-zinc-200 bg-white px-3 py-1 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
              >
                Fechar
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div>
                <label className="block text-sm font-medium text-zinc-700">Serviço</label>
                <select
                  value={cServicoId}
                  onChange={(e) => setCServicoId(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition"
                >
                  <option value="">Seleciona…</option>
                  {servicos.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome} ({s.duracao_minutos} min)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-zinc-700">Nome</label>
                  <input
                    value={cNome}
                    onChange={(e) => setCNome(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition"
                    placeholder="ex: João"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-700">Contacto</label>
                  <input
                    value={cContacto}
                    onChange={(e) => setCContacto(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition"
                    placeholder="ex: 912345678"
                  />
                </div>
              </div>

              {msg && <p className="text-sm font-semibold text-red-700">{msg}</p>}

              <button
                onClick={createBooking}
                disabled={submitting}
                className="w-full rounded-2xl bg-zinc-900 px-4 py-3 font-semibold text-white hover:opacity-95 active:scale-[0.99] transition disabled:opacity-50"
              >
                {submitting ? "A gravar…" : "Confirmar marcação"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
