"use client";
import { useState } from "react";
import { MessageSquareWarning } from "lucide-react";

/** Signaler un problème : le message arrive dans Admin → Messagerie. */
export default function SignalerProbleme() {
  const [ouvert, setOuvert] = useState(false);
  const [message, setMessage] = useState("");
  const [etat, setEtat] = useState<{ ok: boolean; texte: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    setEnvoi(true);
    setEtat(null);
    const res = await fetch("/api/signalements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, page: window.location.pathname, appareil: navigator.userAgent }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    setEnvoi(false);
    if (res?.ok) {
      setMessage("");
      setEtat({ ok: true, texte: "Merci ! Ton message a bien été envoyé." });
      setTimeout(() => setOuvert(false), 2500);
    } else setEtat({ ok: false, texte: data?.error ?? "Envoi impossible hors ligne." });
  }

  if (!ouvert)
    return (
      <button
        onClick={() => {
          setOuvert(true);
          setEtat(null);
        }}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white py-3 text-sm font-medium text-neutral-600"
      >
        <MessageSquareWarning size={16} /> Signaler un problème
      </button>
    );

  return (
    <form onSubmit={envoyer} className="mt-3 rounded-2xl bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold">Signaler un problème</p>
      <p className="mt-0.5 text-xs text-neutral-500">Décris ce qui ne fonctionne pas ou ce qui pourrait être amélioré.</p>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={2000}
        rows={4}
        autoFocus
        placeholder="Ex. : la séance du mardi ne s'affiche pas sur ma tablette…"
        className="mt-3 w-full rounded-xl border border-neutral-200 p-3 text-sm"
      />
      {etat && <p className={`mt-1 text-xs ${etat.ok ? "text-emerald-700" : "text-rose-600"}`}>{etat.texte}</p>}
      <div className="mt-2 flex gap-2">
        <button disabled={envoi || message.trim().length < 3} className="flex-1 rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
          {envoi ? "Envoi…" : "Envoyer"}
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="rounded-xl border border-neutral-200 px-4 text-sm text-neutral-600">
          Annuler
        </button>
      </div>
    </form>
  );
}
