import { GoogleGenAI } from "@google/genai";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "10mb",
    },
  },
  maxDuration: 60,
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface ParsedGeminiError {
  statusCode: number;
  apiStatus: string;
  message: string;
}

function parseGeminiError(err: any): ParsedGeminiError {
  let statusCode = Number(err?.status || err?.code || 0) || 500;
  let apiStatus = String(err?.statusText || "");
  let message = String(err?.message || "Ocorreu um erro ao extrair o texto da imagem.");

  if (message.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(message);
      const inner = parsed?.error || parsed;
      if (inner?.code && !Number.isNaN(Number(inner.code))) {
        statusCode = Number(inner.code);
      }
      if (inner?.status) {
        apiStatus = String(inner.status);
      }
      if (inner?.message) {
        message = String(inner.message);
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }

  return { statusCode, apiStatus, message };
}

function isModelUnavailableError(parsed: ParsedGeminiError): boolean {
  const msg = parsed.message.toLowerCase();
  return (
    parsed.statusCode === 404 ||
    parsed.apiStatus === "NOT_FOUND" ||
    msg.includes("not found") ||
    msg.includes("not available") ||
    msg.includes("no longer available") ||
    msg.includes("not supported")
  );
}

function isTransientError(parsed: ParsedGeminiError): boolean {
  const msg = parsed.message.toLowerCase();
  return (
    parsed.statusCode === 503 ||
    parsed.statusCode === 429 ||
    parsed.statusCode === 500 ||
    parsed.statusCode === 502 ||
    parsed.statusCode === 504 ||
    parsed.apiStatus === "UNAVAILABLE" ||
    parsed.apiStatus === "RESOURCE_EXHAUSTED" ||
    parsed.apiStatus === "INTERNAL" ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("try again later") ||
    msg.includes("rate limit") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("fetch failed")
  );
}

export default async function handler(req: any, res: any) {
  // CORS configuration
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS,PATCH,DELETE,POST,PUT");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido. Use POST." });
  }

  try {
    const rawBody = req.body;
    const body = typeof rawBody === "string" ? JSON.parse(rawBody) : (rawBody || {});
    const { imageBase64, mimeType = "image/jpeg", instruction } = body;

    if (!imageBase64) {
      return res.status(400).json({ error: "Nenhuma imagem foi fornecida para extração." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "A variável de ambiente GEMINI_API_KEY não está configurada na Vercel. Adicione-a em Vercel > Project Settings > Environment Variables.",
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");

    const promptText =
      instruction ||
      "Você é um especialista em OCR e transcrição de documentos. Extraia com precisão máxima TODO o texto visível na imagem. Preserve quebras de linha lógicas, listas, títulos e pontuação. Retorne apenas o texto transcrito, sem preâmbulos, comentários explicativos ou formatação Markdown desnecessária.";

    const candidateModels = Array.from(
      new Set(
        [
          process.env.GEMINI_MODEL,
          "gemini-4-hydrogen",
          "gemini-3.1-flash-lite",
          "gemini-3.8-flash",
          "gemini-3.6-flash",
        ].filter(Boolean) as string[]
      )
    );

    let lastError: any = null;
    let text = "";

    for (let i = 0; i < candidateModels.length; i++) {
      const model = candidateModels[i];
      const maxAttempts = i === 0 ? 2 : 1;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: {
              parts: [
                {
                  inlineData: {
                    data: cleanBase64,
                    mimeType: mimeType || "image/jpeg",
                  },
                },
                {
                  text: promptText,
                },
              ],
            },
          });
          text = response.text || "";
          lastError = null;
          break;
        } catch (err: any) {
          lastError = err;
          const parsed = parseGeminiError(err);
          console.warn(
            `Tentativa ${attempt}/${maxAttempts} com modelo ${model} falhou (${parsed.statusCode} ${parsed.apiStatus}):`,
            parsed.message
          );

          if (isModelUnavailableError(parsed)) {
            break;
          }

          if (isTransientError(parsed)) {
            if (attempt < maxAttempts) {
              const delayMs = 900 + Math.floor(Math.random() * 400);
              await sleep(delayMs);
              continue;
            }
            if (i < candidateModels.length - 1) {
              await sleep(350);
            }
            break;
          }

          throw err;
        }
      }

      if (!lastError) {
        break;
      }
    }

    if (lastError) {
      throw lastError;
    }

    return res.status(200).json({ success: true, text });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    console.error("Erro no OCR (Vercel Handler):", parsed);

    if (
      parsed.statusCode === 503 ||
      parsed.apiStatus === "UNAVAILABLE" ||
      parsed.message.toLowerCase().includes("high demand")
    ) {
      return res.status(503).json({
        error:
          "Os servidores de IA estão com alta demanda no momento (503). Aguarde alguns segundos e tente novamente.",
        retryable: true,
      });
    }

    if (parsed.statusCode === 429 || parsed.apiStatus === "RESOURCE_EXHAUSTED") {
      return res.status(429).json({
        error:
          "Limite temporário de requisições atingido (429). Aguarde alguns instantes e tente novamente.",
        retryable: true,
      });
    }

    if (
      parsed.statusCode === 401 ||
      parsed.statusCode === 403 ||
      parsed.apiStatus === "PERMISSION_DENIED" ||
      parsed.message.includes("API_KEY_INVALID")
    ) {
      return res.status(parsed.statusCode === 401 ? 401 : 403).json({
        error:
          "Chave de API do Gemini inválida ou sem permissão. Verifique a variável GEMINI_API_KEY nas configurações do ambiente.",
        retryable: false,
      });
    }

    return res.status(parsed.statusCode >= 400 && parsed.statusCode < 600 ? parsed.statusCode : 500).json({
      error: parsed.message || "Ocorreu um erro ao extrair o texto da imagem.",
      retryable: isTransientError(parsed),
    });
  }
}
