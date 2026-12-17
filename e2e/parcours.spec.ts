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
  await page.getByRole("button", { name: /va le voir éclore/ }).click();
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
