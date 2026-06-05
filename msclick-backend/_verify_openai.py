"""Live OpenAI connectivity check — confirms the configured key + model work."""
import config
from openai import OpenAI

print("model:", config.OPENAI_MODEL, "key_len:", len(config.OPENAI_API_KEY))
try:
    c = OpenAI(api_key=config.OPENAI_API_KEY)
    r = c.chat.completions.create(
        model=config.OPENAI_MODEL,
        messages=[{"role": "user", "content": "reply with the single word: pong"}],
        max_tokens=5,
    )
    print("OPENAI_LIVE_OK:", r.choices[0].message.content.strip())
except Exception as e:
    print("OPENAI_LIVE_FAIL:", type(e).__name__, str(e)[:300])
