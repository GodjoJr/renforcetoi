import { describe, expect, it } from "vitest";
import { adressePushAutorisee } from "@/lib/pushHotes";

describe("adresses de notification autorisées", () => {
  it("accepte Apple, Google, Mozilla, Microsoft en https", () => {
    expect(adressePushAutorisee("https://web.push.apple.com/abc")).toBe(true);
    expect(adressePushAutorisee("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(adressePushAutorisee("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(adressePushAutorisee("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
  });
  it("refuse toute autre adresse", () => {
    expect(adressePushAutorisee("https://exemple.fr/push")).toBe(false);
    expect(adressePushAutorisee("https://push.apple.com.exemple.fr/x")).toBe(false);
    expect(adressePushAutorisee("http://web.push.apple.com/x")).toBe(false);
    expect(adressePushAutorisee("pas une url")).toBe(false);
  });
});

describe("retrait du consentement santé", () => {
  it("efface les ressentis enregistrés", async () => {
    const { useStore } = await import("@/lib/store");
    const { programme } = await import("./helpers");
    const p = programme();
    p.sessions[0] = { ...p.sessions[0], feedbackAvant: { sommeil: 1, motivation: 5, fatigue: 5, courbatures: 4 }, feedbackApres: { difficulte: 4, satisfaction: 2, douleur: 5, performance: "comme_prevu" } };
    useStore.setState({ programs: [p] });
    useStore.getState().effacerDonneesSante();
    const s = useStore.getState().programs[0].sessions[0];
    expect(s.feedbackAvant).toEqual({ sommeil: 3, motivation: 3, fatigue: 3, courbatures: 3 });
    expect(s.feedbackApres?.douleur).toBe(1);
    expect(useStore.getState().profile.consentementSante).toBe(false);
  });
});

describe("inscription sur invitation uniquement", () => {
  it("n'accepte que le code AMI d'un compte existant", async () => {
    const { codeParrainage, parrainDepuisCode } = await import("@/lib/parrainage");
    const membres = [{ id: "u1" }, { id: "u2" }];
    expect(parrainDepuisCode(codeParrainage("u2"), membres)?.id).toBe("u2");
    expect(parrainDepuisCode(codeParrainage("u2").toLowerCase(), membres)?.id).toBe("u2");
    expect(parrainDepuisCode(codeParrainage("inconnu"), membres)).toBeNull(); // format valide, compte inexistant
    expect(parrainDepuisCode("AMI-AAAAAA", membres)).toBeNull();
    expect(parrainDepuisCode("", membres)).toBeNull();
    expect(parrainDepuisCode("code-admin-general", membres)).toBeNull();
  });
});

describe("suivi des erreurs", () => {
  it("décrit les rejets qui ne sont pas des Error", async () => {
    const { decrireValeur } = await import("@/lib/erreurs");
    expect(decrireValeur(undefined)).toBe("Rejet sans motif (undefined)");
    expect(decrireValeur("oups")).toBe("oups");
    expect(decrireValeur({ code: 42 })).toBe('Valeur non-Error (Object) : {"code":42}');
  });
});
