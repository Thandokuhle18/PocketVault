import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import App from "./App";

const { mockUseAuth, mockFrom } = vi.hoisted(() => ({ mockUseAuth: vi.fn(), mockFrom: vi.fn() }));
vi.mock("./lib/auth", () => ({ AuthProvider: ({ children }: { children: React.ReactNode }) => children, useAuth: mockUseAuth }));
vi.mock("./lib/supabase", () => ({ supabase: { from: mockFrom } }));

function CurrentPath() { return <output data-testid="path">{useLocation().pathname}</output>; }
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Review route access", () => {
  it("shows the denial and redirects Staff to the Ledger", async () => {
    mockUseAuth.mockReturnValue({ session: { user: { id: "staff-1" } }, loading: false, membershipLoading: false, membership: { role: "Staff", businessId: "business-1" }, signOut: vi.fn() });
    mockFrom.mockImplementation(() => {
      const builder: Record<string, unknown> = {};
      for (const method of ["select", "eq", "order", "in"]) builder[method] = vi.fn(() => builder);
      builder.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve, reject);
      return builder;
    });
    render(<MemoryRouter initialEntries={["/review"]}><App /><CurrentPath /></MemoryRouter>);
    expect(await screen.findByText("You can't do that.")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("path")).toHaveProperty("textContent", "/ledger"));
  });
});
