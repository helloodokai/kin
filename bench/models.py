"""The simulated person and the judge: plain chat calls asking for a JSON object, on OpenAI, on Ollama's cloud
(BENCH_PERSON and BENCH_JUDGE as ollama-cloud:model), or on SubQ when BENCH_SUBQ is set. Keys come from the environment and are never printed."""
import json, os, re, time, urllib.request
from doors import subq, subq_key, SUBQ_URL
import spend


def reply_json(text):
    """The JSON object in a reply, also when it comes wrapped in a code fence or a sentence."""
    try:
        return json.loads(text)
    except ValueError:
        m = re.search(r"\{.*\}", text or "", re.S)
        if not m:
            raise
        return json.loads(m.group(0))


def ask_json(model, system, user, tries=3):
    if subq():
        # SubQ only takes a JSON schema, so the object is asked for in words and read out of the reply
        url, key = SUBQ_URL, subq_key()
        payload = {"model": "subq-savant-1.4", "reasoning_effort": "low",
                   "messages": [{"role": "system", "content": system + "\n\nReply with one JSON object and nothing else."},
                                {"role": "user", "content": user}]}
    elif model.startswith("ollama-cloud:"):
        url, key = "https://ollama.com/v1/chat/completions", os.environ["OLLAMA_API_KEY"]
        payload = {"model": model.split(":", 1)[1],
                   "messages": [{"role": "system", "content": system + "\n\nReply with one JSON object and nothing else."},
                                {"role": "user", "content": user}]}
    else:
        url, key = "https://api.openai.com/v1/chat/completions", os.environ["OPENAI_API_KEY"]
        payload = {"model": model, "response_format": {"type": "json_object"}, "reasoning_effort": "low",
                   "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}
    body = json.dumps(payload).encode()
    for i in range(tries):
        try:
            req = urllib.request.Request(url, body, {"Authorization": "Bearer " + key, "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=240) as r:
                got = json.load(r)
            u = got.get("usage") or {}
            spend.add(payload["model"], u.get("prompt_tokens", 0), u.get("completion_tokens", 0))
            return reply_json(got["choices"][0]["message"]["content"])
        except Exception as e:  # network blips and the odd non-JSON reply: try again
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"model call failed: {last}")
