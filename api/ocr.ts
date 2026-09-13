import { GoogleGenAI } from "@google/genai";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "10mb",
    },
  },
  maxDuration: 60,
};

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

    const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const response = await ai.models.generateContent({
      model: modelName,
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

    const text = response.text || "";
    return res.status(200).json({ success: true, text });
  } catch (error: any) {
    console.error("Erro no OCR (Vercel Handler):", error);
    return res.status(500).json({
      error: error?.message || "Ocorreu um erro ao extrair o texto da imagem.",
    });
  }
}
