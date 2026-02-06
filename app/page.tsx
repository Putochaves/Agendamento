"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { supabase } from "../lib/supabaseClient";
import { useRouter } from "next/navigation";

type Profissional = { id: string; nome: string; ativo: boolean | null };
type Servico = { id: string; nome: string; slots: number; duracao_minutos: number; ativo: boolean };
type Profile = { id: string; role: string | null; nome?: string | null };

const SLOT_MIN = 45;

function hhmmToMin(t: string) {
  const [hh, mm] = t.split(":").map(Number);
  return hh * 60 + mm;
}
function minToHHMM(min: number) {
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

const fade = {
  initial: { opacity: 0, y: 10, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  exit: { opacity: 0, y: -10, filter: "blur(8px)" },
};

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-white shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)] ring-1 ring-black/5 overflow-hidden">
      <div className="p-6">
        <p className="text-xs font-semibold tracking-widest text-zinc-500">{title.toUpperCase()}</p>
        {subtitle && (
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-zinc-900">{subtitle}</h2>
        )}
      </div>
      <div className="px-6 pb-6">{children}</div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-sm font-medium text-zinc-700">{children}</label>;
}

function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={
        "mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 " +
        "outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition " +
        (props.className ?? "")
      }
    />
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={
        "mt-1 w-full rounded-2xl border border-zinc-200 bg-white px-3 py-2 " +
        "outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 transition " +
        (props.className ?? "")
      }
    />
  );
}

function ButtonPrimary(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={
        "w-full rounded-2xl bg-fuchsia-500 px-4 py-3 font-semibold text-white " +
        "hover:opacity-95 active:scale-[0.99] transition disabled:opacity-50 disabled:cursor-not-allowed " +
        (props.className ?? "")
      }
    />
  );
}

function ButtonGhost(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={
        "rounded-2xl border border-zinc-200 bg-white px-4 py-2 font-semibold text-zinc-900 " +
        "hover:bg-zinc-50 active:scale-[0.99] transition disabled:opacity-50 disabled:cursor-not-allowed " +
        (props.className ?? "")
      }
    />
  );
}

type Step = 0 | 1 | 2 | 3;

export default function Home() {
  const router = useRouter();

  // auth
  const [checking, setChecking] = useState(true);
  // perfil
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [meEmail, setMeEmail] = useState<string | null>(null);
  const [meProfile, setMeProfile] = useState<Profile | null>(null);

  const [profissionais, setProfissionais] = useState<Profissional[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);

  const [step, setStep] = useState<Step>(0);

  const [servicoId, setServicoId] = useState("");
  const [profissionalId, setProfissionalId] = useState("");

  const [data, setData] = useState("");
  const [slotsDisponiveis, setSlotsDisponiveis] = useState<string[]>([]);
  const [horaInicio, setHoraInicio] = useState("");

  const [clienteNome, setClienteNome] = useState("");
  const [clienteContacto, setClienteContacto] = useState("");

  const [loadingBase, setLoadingBase] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [msg, setMsg] = useState<string | null>(null);

  const servicoSelecionado = useMemo(
    () => servicos.find((s) => s.id === servicoId) ?? null,
    [servicos, servicoId]
  );

  const progressPct = useMemo(() => ((step + 1) / 4) * 100, [step]);

  // ✅ hook antes do return condicional
  const galleryItems = useMemo(
    () =>
      Array.from({ length: 6 }).map((_, i) => ({
        id: `g${i}`,
        nome: "######",
        preco: "$$$$$$",
      })),
    []
  );

  useEffect(() => {
    (async () => {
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

      setChecking(false);
    })();
  }, [router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function loadBase() {
    setLoadingBase(true);
    setMsg(null);

    const p = await supabase
      .from("Profissional")
      .select("id,nome,ativo")
      .or("ativo.is.null,ativo.eq.true")
      .order("nome", { ascending: true });

    if (p.error) {
      setMsg(p.error.message);
      setLoadingBase(false);
      return;
    }

    const s = await supabase
      .from("Servico")
      .select("id,nome,slots,duracao_minutos,ativo")
      .eq("ativo", true)
      .order("nome", { ascending: true });

    if (s.error) {
      setMsg(s.error.message);
      setLoadingBase(false);
      return;
    }

    const pList = (p.data ?? []) as Profissional[];
    const sList = (s.data ?? []) as Servico[];

    setProfissionais(pList);
    setServicos(sList);

    if (!servicoId && sList[0]?.id) setServicoId(sList[0].id);
    if (!profissionalId && pList[0]?.id) setProfissionalId(pList[0].id);

    setLoadingBase(false);
  }

  async function loadSlots(pid: string, sid: string, d: string) {
    setSlotsDisponiveis([]);
    setHoraInicio("");
    if (!pid || !sid || !d) return;

    setLoadingSlots(true);

    const res = await fetch("/api/slots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profissional_id: pid, servico_id: sid, data: d }),
    });

    const json = await res.json().catch(() => ({}));
    setLoadingSlots(false);

    if (!res.ok) {
      setMsg("Erro nos horários: " + (json?.error ?? "desconhecido"));
      return;
    }

    setSlotsDisponiveis(Array.isArray(json?.slots) ? json.slots : []);
  }

  useEffect(() => {
    loadBase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setMsg(null);
    if (step >= 1) loadSlots(profissionalId, servicoId, data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profissionalId, servicoId, data]);

  function next() {
    setMsg(null);
    setStep((s) => (Math.min(3, s + 1) as Step));
  }
  function back() {
    setMsg(null);
    setStep((s) => (Math.max(0, s - 1) as Step));
  }

  function canStep1() {
    return !!servicoId && !!profissionalId;
  }
  function canStep2() {
    return !!data && !!horaInicio;
  }
  function canStep3() {
    return !!clienteNome.trim() && !!clienteContacto.trim();
  }

  async function confirmar() {
    setMsg(null);
    if (!servicoSelecionado) return;

    const selected = new Date(`${data}T${horaInicio}`);
    if (selected.getTime() < Date.now()) {
      setMsg("Data/hora no passado.");
      return;
    }

    const duracaoMin = (servicoSelecionado.slots || 1) * SLOT_MIN;
    const fim = minToHHMM(hhmmToMin(horaInicio) + duracaoMin);

    setSubmitting(true);

    const { error } = await supabase.from("Agendamento").insert([
      {
        profissional_id: profissionalId,
        servico_id: servicoId,
        data,
        hora_inicio: horaInicio,
        hora_fim: fim,
        cliente_nome: clienteNome,
        cliente_contacto: clienteContacto,
        status: "ativo",
      },
    ]);

    setSubmitting(false);

    if (error) {
     if (error.code === "23P01") {
    setMsg("Esse horário já foi reservado. Escolhe outro.");
  } else {
    setMsg("Erro ao guardar: " + error.message);
  }
  return;
    }

    setMsg("✅ Marcação confirmada!");
    setHoraInicio("");
    setClienteNome("");
    setClienteContacto("");
    await loadSlots(profissionalId, servicoId, data);
    setStep(0);
  }

  // ✅ só depois de TODOS os hooks
  if (checking) return null;

  return (
    <main className="min-h-screen bg-[#fbfbfd]">
      {/* HERO */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-rose-100 via-white to-white" />
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-fuchsia-200/60 blur-3xl" />
        <div className="absolute -top-10 -left-24 h-72 w-72 rounded-full bg-amber-200/40 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-6 pt-10 pb-8">
          {/* top row */}
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-widest text-zinc-500">VIVA BEAUTY</p>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="rounded-2xl border border-zinc-200 bg-white/80 px-4 py-2 font-semibold text-zinc-900 hover:bg-white active:scale-[0.99] transition backdrop-blur"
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

          {/* title + progress */}
          <div className="mt-10 flex flex-col items-center text-center gap-4">
            <h1 className="text-5xl font-extrabold tracking-tight text-zinc-900">
              Marcações online
            </h1>
            <p className="max-w-2xl text-zinc-600">
              Um look para toda ocasião. Escolhe serviço, profissional e horário disponível.
            </p>

            <div className="w-full max-w-md">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-600">
                <span>Serviço</span>
                <span>Data</span>
                <span>Cliente</span>
                <span>Confirmar</span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-white/70 ring-1 ring-black/5 overflow-hidden">
                <div className="h-full bg-zinc-900/80" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="mx-auto max-w-6xl px-6 pb-14">
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr] mt-6">
          {/* WIZARD */}
          <Card title="Marcação" subtitle="Confirma em minutos">
            {loadingBase ? (
              <p className="text-zinc-700">A carregar…</p>
            ) : (
              <AnimatePresence mode="wait">
                {/* STEP 0 */}
                {step === 0 && (
                  <motion.div key="step0" {...fade} transition={{ duration: 0.35 }}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label>Serviço</Label>
                        <Select value={servicoId} onChange={(e) => setServicoId(e.target.value)}>
                           <option value="">Seleciona um serviço</option>
                          {servicos.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nome} ({s.slots * 45} min)
                            </option>
                          ))}
                        </Select>
                      </div>

                      <div>
                        <Label>Profissional</Label>
                        <Select
                          value={profissionalId}
                          onChange={(e) => setProfissionalId(e.target.value)}
                        >
                          {profissionais.length ? (
                            profissionais.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nome}
                              </option>
                            ))
                          ) : (
                            <option value="">Sem profissionais</option>
                          )}
                        </Select>
                      </div>
                    </div>

                    <div className="mt-6 flex justify-end">
                      <ButtonPrimary disabled={!canStep1()} onClick={next}>
                        Continuar
                      </ButtonPrimary>
                    </div>
                  </motion.div>
                )}

                {/* STEP 1 */}
                {step === 1 && (
                  <motion.div key="step1" {...fade} transition={{ duration: 0.35 }}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label>Data</Label>
                        <Input
                         type="date"
                         value={data}
                         min={new Date().toISOString().slice(0, 10)}
                         onChange={(e) => {
                            setData(e.target.value);
                             setHoraInicio("");
                             }} />
                      </div>
                      <div>
                        <Label>Hora</Label>
                        <Select
                          value={horaInicio}
                          onChange={(e) => setHoraInicio(e.target.value)}
                          disabled={!data || loadingSlots}
                        >
                          {data && !loadingSlots && slotsDisponiveis.length === 0 && (
                             <p className="mt-2 text-sm font-semibold text-zinc-700">
                             Sem horários disponíveis para este dia.
                             </p>
                           )}
                          <option value="">
                            {loadingSlots
                              ? "A carregar..."
                              : slotsDisponiveis.length
                                ? "Escolhe uma hora"
                                : "Sem horários"}
                          </option>
                          {slotsDisponiveis.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </div>

                    <div className="mt-6 flex justify-between">
                      <ButtonGhost onClick={back}>Voltar</ButtonGhost>
                     <ButtonPrimary disabled={!canStep2() || loadingSlots} onClick={next}>
                        {loadingSlots ? "A carregar..." : "Continuar"}
                       </ButtonPrimary>
                    </div>
                  </motion.div>
                )}

                {/* STEP 2 */}
                {step === 2 && (
                  <motion.div key="step2" {...fade} transition={{ duration: 0.35 }}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label>Nome</Label>
                        <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} />
                      </div>
                      <div>
                        <Label>Contacto</Label>
                        <Input
                          value={clienteContacto}
                          onChange={(e) => setClienteContacto(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="mt-6 flex justify-between">
                      <ButtonGhost onClick={back}>Voltar</ButtonGhost>
                      <ButtonPrimary disabled={!canStep3()} onClick={next}>
                        Continuar
                      </ButtonPrimary>
                    </div>
                  </motion.div>
                )}

                {/* STEP 3 */}
                {step === 3 && (
                  <motion.div key="step3" {...fade} transition={{ duration: 0.35 }}>
                    <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                      <p className="text-sm font-semibold text-zinc-900">Resumo</p>

                      <div className="mt-3 grid gap-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-zinc-600">Serviço</span>
                          <span className="font-semibold">{servicoSelecionado?.nome ?? "-"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-600">Duração</span>
                          <span className="font-semibold">
                            {(servicoSelecionado?.slots ?? 1) * 45} min
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-600">Data</span>
                          <span className="font-semibold">{data || "-"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-600">Hora</span>
                          <span className="font-semibold">{horaInicio || "-"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-600">Nome</span>
                          <span className="font-semibold">{clienteNome || "-"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-600">Contacto</span>
                          <span className="font-semibold">{clienteContacto || "-"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex justify-between gap-3">
                      <ButtonGhost onClick={back}>Voltar</ButtonGhost>
                      <ButtonPrimary disabled={submitting} onClick={confirmar}>
                        {submitting ? "A confirmar..." : "Confirmar"}
                      </ButtonPrimary>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {msg && <p className="mt-4 text-sm font-semibold text-zinc-800">{msg}</p>}
          </Card>

          {/* RIGHT */}
          <div className="space-y-6">
            <div className="rounded-3xl bg-white p-6 ring-1 ring-black/5 shadow-[0_25px_80px_-45px_rgba(0,0,0,0.45)]">
              <p className="text-xs font-semibold tracking-widest text-zinc-500">GALERIA</p>
              <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900">
                Cortes & inspirações
              </h3>
              <p className="mt-2 text-sm text-zinc-600">
                Em breve: fotos reais do teu portfólio.
              </p>

              {/* imagens + nome/preço */}
              <div className="mt-5 grid grid-cols-3 gap-3">
                {galleryItems.map((it) => (
                  <div key={it.id} className="space-y-2">
                    <div className="aspect-square rounded-2xl bg-zinc-100 ring-1 ring-black/5" />
                    <div className="flex items-center justify-between px-1">
                      <p className="text-xs font-semibold text-zinc-800">{it.nome}</p>
                      <p className="text-xs font-bold text-zinc-900">{it.preco}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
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
                <h2 className="mt-2 text-xl font-extrabold tracking-tight text-zinc-900">
                  A tua conta
                </h2>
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
    </main>
  );
}
