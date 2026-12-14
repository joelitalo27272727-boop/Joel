// Cloudflare Worker: guarda os segredos. NUNCA escreva chaves neste arquivo.
const PRODUTOS = { basica: "Conta Básica (R$ 10)", pro: "Conta Pro (R$ 25)", vip: "Conta VIP (R$ 50)" };
const CLIENT_ID = "1578925064655478905";
const REGRA = "Você é o assistente de uma loja. Responda em português, de forma curta e direta.";
const GOOGLE = "https://generativelanguage.googleapis.com/v1beta/models/";

// A ordem precisa ser a mesma da lista IAS do index.html
const IAS = [
  { chave: "GEMINI_API_KEY", modelo: "gemini-3.8-flash", gemini: true },
  { chave: "GEMINI_API_KEY", modelo: "gemini-3.7-flash", gemini: true },
  { chave: "GROQ_API_KEY", modelo: "openai/gpt-oss-20b", url: "https://api.groq.com/openai/v1/chat/completions" },
  { chave: "OPENROUTER_API_KEY", modelo: "openrouter/free", url: "https://openrouter.ai/api/v1/chat/completions" },
  { chave: "MISTRAL_API_KEY", modelo: "mistral-small-latest", url: "https://api.mistral.ai/v1/chat/completions" },
  { chave: "CEREBRAS_API_KEY", modelo: "gpt-oss-120b", url: "https://api.cerebras.ai/v1/chat/completions" },
];
const ultimo = new Map(); // limite simples contra spam

async function post(url, headers, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw Error("API respondeu " + r.status);
  return r.status === 204 ? {} : r.json();
}

async function perguntar(ia, env, mensagens) {
  if (!env[ia.chave]) throw Error("sem chave");
  if (ia.gemini) {
    const d = await post(GOOGLE + ia.modelo + ":generateContent", { "x-goog-api-key": env[ia.chave] }, {
      systemInstruction: { parts: [{ text: REGRA }] },
      contents: mensagens.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    });
    return d.candidates[0].content.parts.map(p => p.text || "").join("");
  }
  const d = await post(ia.url, { Authorization: "Bearer " + env[ia.chave] },
    { model: ia.modelo, messages: [{ role: "system", content: REGRA }, ...mensagens] });
  return d.choices[0].message.content;
}

export default {
  async fetch(req, env) {
    const cors = { "Access-Control-Allow-Origin": env.SITE_ORIGEM,
      "Access-Control-Allow-Headers": "Content-Type, Authorization" };
    const json = (obj, status = 200) => Response.json(obj, { status, headers: cors });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      // Confere se o login é real e feito pelo SEU app do Discord
      const a = await fetch("https://discord.com/api/oauth2/@me", { headers: { Authorization: req.headers.get("Authorization") || "" } });
      const login = a.ok ? await a.json() : null;
      if (login?.application.id !== CLIENT_ID) return json({ erro: "Entre com o Discord de novo." }, 401);
      const user = login.user;
      const rota = new URL(req.url).pathname;
      const corpo = await req.json();

      const marca = user.id + rota, espera = rota === "/pedido" ? 60000 : 2000;
      if (Date.now() - (ultimo.get(marca) || 0) < espera) return json({ erro: "Espere um pouco e tente de novo." }, 429);
      ultimo.set(marca, Date.now());

      if (rota === "/pedido") {
        const produto = PRODUTOS[corpo.id];
        if (!produto || !/^PED[A-Z0-9]{1,8}$/.test(corpo.codigo)) return json({ erro: "Pedido inválido." }, 400);
        await post(env.DISCORD_WEBHOOK, {}, {
          content: `<@${env.DONO_ID}> novo pedido **${corpo.codigo}**\nProduto: ${produto}\nCliente: <@${user.id}>\n⚠️ Confira no banco se o Pix caiu antes de entregar.`,
          allowed_mentions: { users: [env.DONO_ID, user.id] },
        });
        return json({ convite: env.CONVITE });
      }

      if (rota === "/chat") {
        const mensagens = corpo.mensagens.slice(-9).map(m => ({
          role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 2000) }));
        // Se uma IA der erro, passa para a próxima
        for (let i = 0; i < IAS.length; i++) {
          const n = ((Number(corpo.ia) || 0) + i) % IAS.length;
          try { return json({ texto: await perguntar(IAS[n], env, mensagens), ia: n }); } catch {}
        }
        return json({ erro: "Nenhuma IA respondeu. Confira as chaves." }, 502);
      }

      if (rota === "/voz") {
        for (const modelo of ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"]) {
          try {
            const d = await post(GOOGLE + modelo + ":generateContent", { "x-goog-api-key": env.GEMINI_API_KEY }, {
              contents: [{ parts: [{ text: String(corpo.texto).slice(0, 600) }] }],
              generationConfig: { responseModalities: ["AUDIO"],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: corpo.voz || "Kore" } } } },
            });
            const som = d.candidates[0].content.parts[0].inlineData;
            return json({ audio: som.data, tipo: som.mimeType });
          } catch {}
        }
        return json({ erro: "A voz da API falhou agora." }, 502);
      }
      return json({ erro: "Rota não existe." }, 404);
    } catch {
      return json({ erro: "Erro no servidor." }, 500);
    }
  },
};
