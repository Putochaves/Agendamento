import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

const SLOT_MIN = 45;

function dayOfWeek(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCDay(); // 0..6
}

function parseTimeToMin(t: string) {
  const [hh, mm] = t.split(":").map(Number);
  return hh * 60 + mm;
}

function minToHHMM(min: number) {
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function overlaps(a0: number, a1: number, b0: number, b1: number) {
  return a0 < b1 && a1 > b0;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const profissional_id = String(body.profissional_id ?? "");
    const servico_id = String(body.servico_id ?? "");
    const data = String(body.data ?? ""); // YYYY-MM-DD

    if (!profissional_id || !servico_id || !data) {
      return NextResponse.json({ error: "Dados em falta." }, { status: 400 });
    }

    // 1) serviço
    const serv = await supabaseServer
      .from("Servico")
      .select("slots,ativo")
      .eq("id", servico_id)
      .maybeSingle();

    if (serv.error) return NextResponse.json({ error: serv.error.message }, { status: 500 });
    if (!serv.data || !serv.data.ativo) return NextResponse.json({ slots: [] });

    const slots = Number(serv.data.slots);
    const needMin = slots * SLOT_MIN;

    const dow = dayOfWeek(data);

    // 2) disponibilidade
    const disp = await supabaseServer
      .from("DisponibilidadeProfissional")
      .select("hora_inicio,hora_fim,ativo")
      .eq("profissional_id", profissional_id)
      .eq("dia_semana", dow)
      .eq("ativo", true)
      .order("hora_inicio", { ascending: true });

    if (disp.error) return NextResponse.json({ error: disp.error.message }, { status: 500 });

    // 3) agendamentos ativos do dia
    const ag = await supabaseServer
      .from("Agendamento")
      .select("hora_inicio,hora_fim,status")
      .eq("profissional_id", profissional_id)
      .eq("data", data)
      .eq("status", "ativo");

    if (ag.error) return NextResponse.json({ error: ag.error.message }, { status: 500 });

    const busy = (ag.data ?? []).map((x: any) => ({
      start: parseTimeToMin(x.hora_inicio),
      end: parseTimeToMin(x.hora_fim),
    }));

    // 4) gerar slots
    const out: number[] = [];

    for (const w of disp.data ?? []) {
      const winStart = parseTimeToMin(w.hora_inicio);
      const winEnd = parseTimeToMin(w.hora_fim);

      for (let start = winStart; start + needMin <= winEnd; start += SLOT_MIN) {
        const end = start + needMin;

        let ok = true;
        for (const b of busy) {
          if (overlaps(start, end, b.start, b.end)) {
            ok = false;
            break;
          }
        }

        if (ok) out.push(start);
      }
    }

    out.sort((a, b) => a - b);

    return NextResponse.json({
      slots: out.map(minToHHMM),
      duracao_minutos: needMin,
    });
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
}
