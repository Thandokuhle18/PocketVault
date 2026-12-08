import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const password = process.env.SEED_PASSWORD;
if (!password) throw new Error("Missing local E2E account password.");
const runId = randomUUID().slice(0, 8);

async function signIn(page: Page, email: string) {
  await page.goto("/log-in");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

test("Owner adds an income transaction", async ({ page }) => {
  const description = `E2E owner sale ${runId}`;
  await signIn(page, "zodwa@example.com");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/ledger");
  await page.getByRole("button", { name: "Add transaction" }).click();

  const dialog = page.getByRole("dialog", { name: "Add transaction" });
  await dialog.getByRole("button", { name: "Income" }).click();
  await dialog.getByLabel("Description").fill(description);
  await dialog.getByLabel("Amount").fill("345.00");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();

  const transaction = page.locator("main article").filter({ hasText: description });
  await expect(transaction).toBeVisible();
  await expect(transaction.getByText("Approved", { exact: true })).toBeVisible();
});

test("Owner pays a bill", async ({ page }) => {
  const billName = `E2E test bill ${runId}`;
  await signIn(page, "zodwa@example.com");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/bills");
  await page.getByRole("button", { name: "Add bill" }).click();

  const dialog = page.getByRole("dialog", { name: "Add bill" });
  await dialog.getByLabel("Name").fill(billName);
  await dialog.getByLabel("Amount").fill("275.00");
  await dialog.getByLabel("Due date").fill(new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Johannesburg",
  }).format(new Date()));
  await dialog.getByRole("button", { name: "Save", exact: true }).click();

  const bill = page.locator("article").filter({ hasText: billName });
  await expect(bill).toBeVisible();
  await bill.getByRole("button", { name: "Mark paid" }).click();
  await expect(bill).toContainText("Paid");
});

test("Owner approves a pending transaction submitted by Staff", async ({ page, browser }) => {
  const description = `E2E staff expense ${runId}`;
  await signIn(page, "lwazi@example.com");
  await expect(page).toHaveURL(/\/ledger$/);
  await page.getByRole("button", { name: "Add transaction" }).click();

  const dialog = page.getByRole("dialog", { name: "Add transaction" });
  await dialog.getByLabel("Description").fill(description);
  await dialog.getByLabel("Amount").fill("2250.00");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator('[role="status"]').filter({ hasText: "Sent to the owner for approval." })).toBeVisible();
  const staffTransaction = page.locator("main article").filter({ hasText: description });
  await expect(staffTransaction.getByText("Pending", { exact: true })).toBeVisible();

  const ownerContext = await browser.newContext();
  try {
    const ownerPage = await ownerContext.newPage();
    await signIn(ownerPage, "zodwa@example.com");
    await expect(ownerPage).toHaveURL(/\/dashboard$/);
    await ownerPage.goto("/ledger?status=Pending");
    const ownerTransaction = ownerPage.locator("main article").filter({ hasText: description });
    await expect(ownerTransaction.getByText("Pending", { exact: true })).toBeVisible();
    await ownerTransaction.getByRole("button", { name: "Review" }).click();
    await expect(ownerPage.getByRole("dialog", { name: "Approve this transaction?" })).toBeVisible();
    await ownerPage.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(ownerPage.locator('[role="status"]').filter({ hasText: "Transaction approved" })).toBeVisible();
    await expect(ownerTransaction).toHaveCount(0);
    await ownerPage.goto("/ledger");
    const approvedTransaction = ownerPage.locator("main article").filter({ hasText: description });
    await expect(approvedTransaction.getByText("Approved", { exact: true })).toBeVisible();
  } finally {
    await ownerContext.close();
  }
});
