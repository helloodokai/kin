# 0004: Service keys are Vow secrets named at run time

Status: accepted
Scope: the `keep_secret` and `fetch` doors, the `ask` form's `secret` field

## Context

kin learns services while it runs, so it cannot write `secret("NAME", "host")` with literals.
Keys must still never reach the model, a prompt or a log (SPEC section 12, item 4).
Vow v0.26 allows a computed name and host (warning W0570): the secret is still a stand-in, bound to
the first host it is used with, and model calls swap any raw secret value back to its stand-in.

## Decision

- The model's own key is the runtime's business (`ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in the
  keychain or environment). kin's code never reads it.
- A key typed into a `secret` field MUST go straight to `keychain_set(name, value)`. Its name and
  host are stored as an ordinary document; its value is never stored or returned.
- `fetch` MUST put keys into requests only through `secret(name, host)`, with the host stored for
  that key. The model only ever sees and writes the stand-in.
- The network stays open (plain `Net`). The boundary for keys is the host each key is bound to.

## Consequences

- `vowc review main.vow` says "secrets named at run time, each only to the host it was first used with".
- A key cannot be sent to two hosts in one run; asking for that stops the program.
- kin needs Vow v0.26 or later.

Check: no door returns a secret's value, and `grep -rn "keychain_set" *.vow` shows one call, in `keep_secret`.
