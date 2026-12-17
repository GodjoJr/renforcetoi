"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SeanceDetail from "@/components/SeanceDetail";

function Contenu() {
  const id = useSearchParams().get("id") ?? "";
  return <SeanceDetail key={id} id={id} />;
}

export default function SeancePage() {
  return (
    <Suspense fallback={null}>
      <Contenu />
    </Suspense>
  );
}
