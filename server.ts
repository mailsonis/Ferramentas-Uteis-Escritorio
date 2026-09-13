import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Body parser with 50mb limit for high-resolution images
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // OCR Endpoint to extract text from images using Gemini 3.7 Flash
  app.post("/api/ocr", async (req, res) => {
    try {
      const { imageBase64, mimeType = "image/jpeg", instruction } = req.body;

      if (!imageBase64) {
        return res.status(400).json({ error: "Nenhuma imagem foi fornecida." });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Chave GEMINI_API_KEY não encontrada no ambiente do servidor.",
        });
      }

      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      // Extract raw base64 if data URI prefix is present
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");

      const promptText = instruction || 
        "Você é um especialista em OCR e transcrição de documentos. Extraia com precisão máxima TODO o texto visível na imagem. Preserve quebras de linha lógicas, listas, títulos e pontuação. Retorne apenas o texto transcrito, sem preâmbulos, comentários explicativos ou formatação Markdown desnecessária.";

      const candidateModels = [
        process.env.GEMINI_MODEL,
        "gemini-3.8-flash",
        "gemini-3.6-flash",
        "gemini-flash-latest",
      ].filter(Boolean) as string[];

      let lastError: any = null;
      let text = "";

      for (const model of candidateModels) {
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
          console.warn(`Tentativa com modelo ${model} falhou:`, err?.message || err);
          const errMsg = String(err?.message || "");
          if (errMsg.includes("404") || errMsg.includes("NOT_FOUND") || errMsg.includes("not available") || errMsg.includes("is no longer available")) {
            continue;
          }
          throw err;
        }
      }

      if (lastError && !text) {
        throw lastError;
      }

      res.json({ success: true, text });
    } catch (error: any) {
      console.error("Erro ao realizar OCR:", error);
      res.status(500).json({
        error: error?.message || "Ocorreu um erro ao extrair o texto da imagem.",
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();
