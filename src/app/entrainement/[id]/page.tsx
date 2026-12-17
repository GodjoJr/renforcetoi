import { redirect } from "next/navigation";

// Ancienne adresse des séances : redirige vers /entrainement/seance?id=…
export default async function AncienneAdresseSeance({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/entrainement/seance?id=${encodeURIComponent(id)}`);
}
