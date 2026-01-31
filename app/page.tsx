"use client";

import { supabase } from "../lib/supabaseClient";
import { useState } from "react";

export default function Home() {
  const [service, setService] = useState("Corte (30 min)");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <main className="min-h-screen bg-zinc-50 p-6">
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl font-bold text-zinc-900">Marcações</h1>
        <p className="mt-2 text-zinc-600">
          Escolhe serviço, data e hora. Depois confirma a marcação.
        </p>

        <div className="mt-6 rounded-xl bg-white p-6 shadow">
          <label className="block text-sm font-medium text-zinc-700">
            Serviço
          </label>
          <select
            className="mt-1 w-full rounded-lg border border-zinc-300 p-2"
            value={service}
            onChange={(e) => setService(e.target.value)}
          >
            <option>Corte (30 min)</option>
            <option>Barba (20 min)</option>
            <option>Manicure (45 min)</option>
            <option>Limpeza facial (60 min)</option>
          </select>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-zinc-700">
                Data
              </label>
              <input
                type="date"
                className="mt-1 w-full rounded-lg border border-zinc-300 p-2"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700">
                Hora
              </label>
              <input
                type="time"
                className="mt-1 w-full rounded-lg border border-zinc-300 p-2"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-zinc-700">
                Nome
              </label>
              <input
                className="mt-1 w-full rounded-lg border border-zinc-300 p-2"
                placeholder="Ex.: João Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-700">
                Contacto (telemóvel ou email)
              </label>
              <input
                className="mt-1 w-full rounded-lg border border-zinc-300 p-2"
                placeholder="Ex.: 9XXXXXXXX"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>
          </div>

          <button
            className="mt-6 w-full rounded-lg bg-black px-4 py-2 font-semibold text-white hover:opacity-90"
            disabled={loading}
            onClick={async () => {
              setMessage(null);

              if (!service || !date || !time || !name || !contact) {
                setMessage("Preenche todos os campos.");
                return;
              }

              // não marcar no passado (simples)
              const selected = new Date(`${date}T${time}`);
              if (selected.getTime() < Date.now()) {
                setMessage("Escolhe uma data/hora no futuro.");
                return;
              }

              setLoading(true);

              const { error } = await supabase.from("Agendamento").insert([
                {
                  "Serviço": service,
                  data: date,
                  Hora: time,
                  Nome: name,
                  Contacto: contact,
                },
              ]);

              setLoading(false);

              if (error) {
                setMessage("Erro ao guardar: " + error.message);
                return;
              }

              setMessage("✅ Marcação guardada com sucesso!");
              setDate("");
              setTime("");
              setName("");
              setContact("");
            }}
          >
            {loading ? "A guardar..." : "Confirmar marcação"}
          </button>

          {message && (
            <p className="mt-3 text-sm font-medium text-zinc-800">{message}</p>
          )}

          <p className="mt-3 text-xs text-zinc-500">
            Próximo passo: guardar isto na base de dados (Supabase).
          </p>
        </div>
      </div>
    </main>
  );
}