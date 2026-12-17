import { describe, expect, it } from "vitest";
import { maintenantDans, messageRappel } from "@/lib/rappels";
import type { DonneesSynchronisees } from "@/lib/store";
import { programme } from "./helpers";

describe("rappels push", () => {
  const p = programme();
  const jour = p.sessions[0].date;
  const donnees: DonneesSynchronisees = {
    profile: { id: "u", prenom: "A", dateInscription: "", notificationsActivees: true, heureRappel: "18:00", chargeActivee: true, avatarId: "renard" },
    programs: [p],
    programActifId: p.id,
  };
  const abo = { heure: "18:00", dernier_envoi: null };

  it("envoie le jour d'une séance, à partir de l'heure choisie", () => {
    expect(messageRappel(donnees, abo, { date: jour, heure: "17:30" })).toBeNull();
    const m = messageRappel(donnees, abo, { date: jour, heure: "18:00" });
    expect(m?.corps).toContain(p.sessions[0].titre);
    expect(m?.url).toContain(p.sessions[0].id);
  });

  it("une seule notification par jour", () => {
    expect(messageRappel(donnees, { ...abo, dernier_envoi: jour }, { date: jour, heure: "18:30" })).toBeNull();
  });

  it("rien les jours sans séance, ni si la séance est faite", () => {
    expect(messageRappel(donnees, abo, { date: "1999-01-01", heure: "18:00" })).toBeNull();
    const fait = { ...donnees, programs: [{ ...p, sessions: p.sessions.map((s, i) => (i === 0 ? { ...s, status: "faite" as const } : s)) }] };
    expect(messageRappel(fait, abo, { date: jour, heure: "18:00" })).toBeNull();
  });

  it("pas de rappel tardif plus de 3 h après l'heure choisie", () => {
    expect(messageRappel(donnees, abo, { date: jour, heure: "21:30" })).toBeNull();
  });

  it("calcule l'heure locale selon le fuseau", () => {
    const t = new Date("2026-07-01T16:10:00Z");
    expect(maintenantDans("Europe/Paris", t)).toEqual({ date: "2026-07-01", heure: "18:10" });
    expect(maintenantDans("America/Martinique", t).heure).toBe("12:10");
  });
});
