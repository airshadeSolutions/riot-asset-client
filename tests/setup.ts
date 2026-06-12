import { beforeEach, vi } from "vitest";

// The client uses the global fetch; tests stub it per-case.
global.fetch = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
});
