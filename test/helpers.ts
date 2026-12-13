/** Thrown by the mocked redirect() so tests can read the target. */
export class RedirectSignal extends Error {
  constructor(public url: string) {
    super(`redirect:${url}`);
  }
}

/** Mutable fake session: set `session.user = null` to test signed-out access. */
export const session: { user: { id: string; name: string } | null } = {
  user: { id: "test-user", name: "Test" },
};
