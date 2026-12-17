"""What a run spends: tokens per model, from kin's own usage door and from the person's and judge's
replies, priced per million tokens (OpenAI standard tier, read 2026-12-16; SubQ is free for now)."""
import threading

PRICES = {"gpt-6.1-terra": (1.0, 5.0), "gpt-6.2-sol": (2.0, 10.0), "subq-savant-1.4": (0.0, 0.0)}
_lock, _used = threading.Lock(), {}


def model_name(m):
    return m.split(":", 1)[1] if m.startswith(("openai:", "anthropic:")) else m


def add(model, tokens_in, tokens_out):
    with _lock:
        a, b = _used.get(model_name(model), (0, 0))
        _used[model_name(model)] = (a + tokens_in, b + tokens_out)


def reset():
    with _lock:
        _used.clear()


def totals():
    """(tokens in, tokens out, dollars, unpriced models) for everything added since reset()"""
    with _lock:
        used = dict(_used)
    cost = sum(i * PRICES[m][0] / 1e6 + o * PRICES[m][1] / 1e6 for m, (i, o) in used.items() if m in PRICES)
    return sum(i for i, _ in used.values()), sum(o for _, o in used.values()), round(cost, 2), [m for m in used if m not in PRICES]


def columns(path, header):
    """Write the header for a new file, or add the spend columns to an older one's header."""
    extra = "\ttokens_in\ttokens_out\tdollars"
    if not path.exists():
        path.write_text(header + extra + "\n")
        return
    first, _, rest = path.read_text().partition("\n")
    if not first.endswith(extra):
        path.write_text(first + extra + "\n" + rest)
