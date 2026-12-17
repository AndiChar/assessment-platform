const BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:14b";

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export async function askOllama(
  messages: ChatMessage[],
  opts?: { timeoutMs?: number; maxTokens?: number }
): Promise<string> {
  const timeoutMs = opts?.timeoutMs ?? 60000;
  const maxTokens = opts?.maxTokens ?? 250;

  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages,
      stream: false,
      keep_alive: "10m",
      options: {
        temperature: 0.3,
        num_predict: maxTokens,
      },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    message?: { content?: string };
  };

  return (data.message?.content ?? "").trim();
}
