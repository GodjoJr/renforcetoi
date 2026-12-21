import { expect, test, type Page } from "@playwright/test";

const dans = (jours: number) => new Date(Date.now() + jours * 86400000).toISOString().slice(0, 10);

async function creerProgramme(page: Page) {
  await page.goto("/programmes/nouveau");
  await page.locator('input[type="date"]').nth(1).fill(dans(70));
  await page.getByRole("button", { name: /créer|générer/i }).last().click();
  await expect(page).toHaveURL(/\/planning/);
}

test("accueil sans programme : invitation à en créer un", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Aucun programme actif")).toBeVisible();
});

test("création d'un programme puis séance mise en avant sur l'accueil", async ({ page }) => {
  await creerProgramme(page);
  await expect(page.getByRole("link").filter({ hasText: /séance|force|stabilité|complète|activation/i }).first()).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Ma semaine")).toBeVisible();
  await expect(page.locator('a[href^="/entrainement/seance?id="]').first()).toBeVisible();
});

test("faire une séance de bout en bout, choisir un œuf, la retrouver dans l'historique", async ({ page }) => {
  await creerProgramme(page);
  await page.goto("/");
  await page.locator('a[href^="/entrainement/seance?id="]').first().click();
  await page.getByRole("button", { name: /Démarrer la séance/ }).click();
  await page.getByRole("button", { name: /J'ai terminé la séance/ }).click();
  await page.getByRole("button", { name: /Valider la séance/ }).click();
  await expect(page.getByText("Séance validée !")).toBeVisible();

  // Première séance : choix de l'œuf du compagnon.
  await page.getByRole("button", { name: "Lapin" }).click();
  await page.getByRole("button", { name: "Choisir cet œuf" }).click();
  // Tant que l'œuf n'a pas éclos, l'accueil est bloqué par une bulle qui y mène.
  await page.goto("/");
  const bulle = page.getByRole("dialog", { name: "Ton œuf va éclore" });
  await expect(bulle).toBeVisible();
  await page.screenshot({ path: "node_modules/.cache/playwright/bulle-oeuf.png" });
  await bulle.getByRole("link", { name: "Voir mon œuf →" }).click();
  await expect(page).toHaveURL(/\/compagnon/);
  await expect(page.getByText(/Comment l'appelles-tu/)).toBeVisible({ timeout: 10_000 });

  await page.goto("/planning?vue=historique");
  await expect(page.getByText(/Séances terminées et sautées.*\(1\)/)).toBeVisible();
});

test("séance guidée plein écran : s'ouvre et se ferme", async ({ page }) => {
  await creerProgramme(page);
  await page.goto("/");
  await page.locator('a[href^="/entrainement/seance?id="]').first().click();
  await page.getByRole("button", { name: /Démarrer la séance/ }).click();
  await page.getByRole("button", { name: /Séance guidée plein écran/ }).click();
  const guidee = page.getByRole("dialog", { name: "Séance guidée" });
  await expect(guidee).toBeVisible();
  await expect(guidee.getByText(/Série 1 \//)).toBeVisible();
  await guidee.getByRole("button", { name: "Quitter le mode guidé" }).click();
  await expect(guidee).toBeHidden();
});

test("mentions légales accessibles", async ({ page }) => {
  await page.goto("/mentions-legales");
  await expect(page.getByRole("heading", { name: /Mentions légales/ })).toBeVisible();
  await expect(page.getByText(/Données personnelles/)).toBeVisible();
});

test("tutoriel de première connexion : on touche l'onglet indiqué, puis récompenses", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog", { name: "Tutoriel : Bienvenue" }).getByRole("button", { name: "C'est parti" }).click();
  const etapes = [["Accueil", "Planning"], ["Planning", "Stats"], ["Stats", "Club"], ["Club", "Profil"]] as const;
  for (const [titre, suivant] of etapes) {
    await expect(page.getByRole("dialog", { name: `Tutoriel : ${titre}` })).toBeVisible();
    if (titre === "Planning") await page.screenshot({ path: "node_modules/.cache/playwright/tuto.png" });
    await page.locator("nav").getByRole("link", { name: suivant }).click();
  }
  await expect(page.getByRole("dialog", { name: "Tutoriel : Profil" })).toBeVisible();
  await page.locator('main a[href="/programmes/nouveau"]').click();
  const fin = page.getByRole("dialog", { name: "Tutoriel : Ton programme" });
  await expect(fin).toBeVisible();
  await expect(page).toHaveURL(/programmes\/nouveau/);
  await fin.getByRole("button", { name: "Terminer" }).click();
  await expect(page.getByText("Bienvenue dans RenforceToi !")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Tutoriel terminé" }).getByText(/\+100 XP/)).toBeVisible();
});

test("tutoriel passé : récompenses reçues quand même", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Passer le tutoriel" }).click();
  await expect(page.getByText("Bienvenue dans RenforceToi !")).toBeVisible();
});

test("revoir le tutoriel depuis le Profil : repart de la 1re étape", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Passer le tutoriel" }).click();
  await page.getByRole("button", { name: "C'est parti !" }).click();
  await page.goto("/profil");
  await page.getByRole("button", { name: /Refaire le tutoriel/ }).click();
  await page.getByRole("dialog", { name: "Tutoriel : Bienvenue" }).getByRole("button", { name: "C'est parti" }).click();
  await expect(page.getByRole("dialog", { name: "Tutoriel : Accueil" })).toBeVisible();
  await page.locator("nav").getByRole("link", { name: "Planning" }).click();
  await expect(page.getByRole("dialog", { name: "Tutoriel : Planning" })).toBeVisible();
});

test("aperçu de la séance : liste les exercices puis se ferme", async ({ page }) => {
  await creerProgramme(page);
  await page.goto("/");
  await page.locator('a[href^="/entrainement/seance?id="]').first().click();
  await page.getByRole("button", { name: "Aperçu de la séance" }).click();
  const apercu = page.getByRole("dialog", { name: "Aperçu de la séance" });
  await expect(apercu).toBeVisible();
  await expect(apercu.getByRole("listitem").first()).toBeVisible();
  await page.screenshot({ path: "node_modules/.cache/playwright/apercu.png" });
  await apercu.getByRole("button", { name: "Fermer l'aperçu" }).click();
  await expect(apercu).toBeHidden();
});

test("bloquer un exercice en fin de séance, puis le réactiver dans le Profil", async ({ page }) => {
  await creerProgramme(page);
  await page.goto("/");
  await page.locator('a[href^="/entrainement/seance?id="]').first().click();
  await page.getByRole("button", { name: /Démarrer la séance/ }).click();
  await page.getByRole("button", { name: /J'ai terminé la séance/ }).click();
  await page.getByText("Un exercice à ne plus revoir ?").click();
  const case1 = page.getByRole("checkbox").first();
  const nom = (await case1.locator("xpath=..").innerText()).trim();
  await case1.check();
  await page.getByRole("button", { name: /Valider la séance/ }).click();
  await expect(page.getByText("Séance validée !")).toBeVisible();
  await page.goto("/profil");
  await page.getByText("Exercices bloqués (1)").click();
  const section = page.locator("details").filter({ hasText: "Exercices bloqués (1)" });
  await expect(section.getByText(nom)).toBeVisible();
  await section.getByRole("button", { name: "Réactiver" }).click();
  await expect(page.getByText("Exercices bloqués (0)")).toBeVisible();
});

test("personnaliser mon programme : notes par catégorie à la création", async ({ page }) => {
  await page.goto("/programmes/nouveau");
  await page.locator('input[type="date"]').nth(1).fill(dans(70));
  await page.getByRole("button", { name: "Personnaliser mon programme" }).click();
  await page.getByRole("radio", { name: "Haut du corps : 5 sur 5" }).click();
  await page.getByRole("radio", { name: "Gainage : 1 sur 5" }).click();
  await expect(page.getByText("modifié")).toBeVisible();
  await page.screenshot({ path: "node_modules/.cache/playwright/ponderation.png" });
  await page.getByRole("button", { name: /créer|générer/i }).last().click();
  await expect(page).toHaveURL(/\/planning/);
  const notes = await page.evaluate(() => JSON.parse(localStorage.getItem("renforcetoi-storage")!).state.programs[0].ponderation);
  expect(notes).toMatchObject({ renforcement_haut: 5, gainage: 1 });
});

test("réglages du programme : se ferment après l'enregistrement", async ({ page }) => {
  await creerProgramme(page);
  await page.goto("/profil");
  await page.getByRole("button", { name: /Réglages|Modifier/ }).first().click();
  await page.getByRole("button", { name: "Intense" }).click();
  await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await expect(page.getByRole("button", { name: "Enregistrer les modifications" })).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Séances à venir mises à jour" })).toBeVisible();
});

test("quoi de neuf : pas pendant le tutoriel, puis fenêtre et visite guidée", async ({ page }) => {
  await page.goto("/");
  // Première connexion : seul le tutoriel s'affiche.
  await expect(page.getByRole("dialog", { name: "Tutoriel : Bienvenue" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Quoi de neuf ?" })).toHaveCount(0);
  await page.getByRole("button", { name: "Passer le tutoriel" }).click();
  await page.getByRole("button", { name: "C'est parti !" }).click();
  await expect(page.getByRole("dialog", { name: "Quoi de neuf ?" })).toHaveCount(0);

  // Une seule fois par mise à jour : simule un appareil resté sur une ancienne version.
  await page.evaluate(() => localStorage.setItem("renforcetoi-nouveautes-vues", "1.0.0"));
  await page.reload();
  const fenetre = page.getByRole("dialog", { name: "Quoi de neuf ?" });
  await expect(fenetre).toBeVisible();
  await page.screenshot({ path: "node_modules/.cache/playwright/quoi-de-neuf.png" });
  await fenetre.getByRole("button", { name: "Voir les changements" }).click();

  await expect(page.getByRole("dialog", { name: "Nouveautés : Notifications du Club" })).toBeVisible();
  await expect(page).toHaveURL(/\/club/);
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByRole("dialog", { name: "Nouveautés : Les séances de tes amis" })).toBeVisible();
  await expect(page.getByText("Bravo, belle régularité !")).toBeVisible();
  await page.screenshot({ path: "node_modules/.cache/playwright/visite-club.png" });
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByRole("dialog", { name: "Nouveautés : Réagir et écrire" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "node_modules/.cache/playwright/visite-echanges.png" });
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page).toHaveURL(/\/profil/);
  await page.getByRole("button", { name: "Terminer" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("dialog", { name: "Quoi de neuf ?" })).toHaveCount(0);
  // Déjà vue : plus rien au rechargement, mais toujours accessible depuis le Profil.
  await page.reload();
  await expect(page.getByRole("heading", { name: /Bon|Bonjour|Bonsoir/ }).first()).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Quoi de neuf ?" })).toHaveCount(0);
  await page.goto("/profil");
  await page.getByRole("button", { name: "✨ Voir les nouveautés" }).click();
  await expect(page.getByRole("dialog", { name: "Quoi de neuf ?" })).toBeVisible();
});
