import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Review from "./Review";

const { mockFrom, mockRpc, mockUseAuth } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn(), mockUseAuth: vi.fn() }));
vi.mock("../lib/supabase", () => ({ supabase: { from: mockFrom, rpc: mockRpc } }));
vi.mock("../lib/auth", () => ({ useAuth: mockUseAuth }));

const flag = { id: "flag-1", transaction_id: "transaction-1", rule: "Large cash", status: "Open", created_at: "2026-11-10T12:00:00Z", review_note: null };
function query(table: string) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in"]) builder[method] = vi.fn(() => builder);
  builder.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => {
    const data = table === "flags" ? [flag] : table === "transaction_audits" ? [] : table === "transactions" ? [{ id: "transaction-1", description: "Wedding deposit", amount: 6000, transaction_date: "2026-11-09", created_by: "owner-1" }] : [{ id: "owner-1", full_name: "Owner A" }];
    return Promise.resolve({ data, error: null }).then(resolve, reject);
  };
  return builder;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });
function renderReview() {
  mockUseAuth.mockReturnValue({ membership: { role: "Owner", businessId: "business-1" } });
  mockFrom.mockImplementation(query);
  mockRpc.mockResolvedValue({ error: null });
  return render(<MemoryRouter><Review /></MemoryRouter>);
}

describe("S11 Review", () => {
  it("shows Owner tabs and the advisory text", async () => {
    renderReview();
    expect(await screen.findByRole("tab", { name: "Flags" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Audit log" })).toBeTruthy();
    expect(screen.getByText("These are warnings, not proof of wrongdoing.")).toBeTruthy();
    expect(await screen.findByText("Wedding deposit")).toBeTruthy();
  });

  it("validates a short review note before calling the RPC", async () => {
    renderReview();
    fireEvent.click(await screen.findByRole("button", { name: "Mark reviewed" }));
    fireEvent.change(screen.getByLabelText("Review note"), { target: { value: "ok" } });
    fireEvent.click(screen.getByRole("button", { name: "Save review" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Enter a note of 3 to 200 characters.");
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
