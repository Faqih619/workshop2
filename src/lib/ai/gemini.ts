import { GoogleGenerativeAI } from "@google/generative-ai";

const MODELS_TO_TRY = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
];

// Reusable helper for any module needing plain text 
export async function generateGeminiText(
  prompt: string,
  timeoutMs = 12000
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in .env.local");
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown = null;

  for (const modelName of MODELS_TO_TRY) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await Promise.race([
        model.generateContent(prompt),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Timed out after ${timeoutMs / 1000}s`)),
            timeoutMs
          )
        ),
      ]);

      const text = result.response.text();
      console.log("AI succeeded using:", modelName);
      return text;
    } catch (err: any) {
      console.error(`Model ${modelName} failed:`, err?.message || err);
      lastError = err;
    }
  }

  throw lastError || new Error("All Gemini models failed.");
}

// Reusable helper for any module needing JSON
export async function generateGeminiJson<T>(
  prompt: string,
  timeoutMs = 12000
): Promise<T> {
  const rawText = await generateGeminiText(prompt, timeoutMs);
  const cleanJson = rawText.replace(/```json|```/g, "").trim();
  return JSON.parse(cleanJson) as T;
}