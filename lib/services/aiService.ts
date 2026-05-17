/**
 * AI Service — Unified image classification module.
 *
 * Reads `geocoding_config.json` at runtime to decide which provider to use:
 *   "activeMode": "api"    → Gemini Vision (cloud)
 *   "activeMode": "custom" → Your own FastAPI/Render endpoint
 *
 * To switch provider, edit `geocoding_config.json`:
 *   { "ai": { "activeMode": "custom", "customApiUrl": "https://your-render-url.com/classify" } }
 */

// No native file system import needed — we use fetch() to read local URIs as base64
import { GoogleGenerativeAI } from '@google/generative-ai';
import appConfig from '../../geocoding_config.json';

export interface AiClassificationResult {
  label: string;          // The identified category name, e.g. "Plastic"
  confidence: number;     // 0 to 1
  allLabels: string[];    // All top suggestions from the model
  suggestedTitle?: string;
  suggestedDescription?: string;
  estimatedPrice?: number;
}

export type AiProviderName = 'gemini' | 'openrouter' | 'huggingface' | 'mistral' | 'custom';

export interface AiProviderResult {
  provider: AiProviderName;
  result?: AiClassificationResult;
  error?: string;
}

export interface AiCompareResult {
  mode: 'compare';
  results: AiProviderResult[];
  best?: AiClassificationResult;
  bestProvider?: AiProviderName;
}

function isCompareResult(value: AiClassificationResult | AiCompareResult): value is AiCompareResult {
  return (value as AiCompareResult).mode === 'compare';
}

async function imageUriToBase64(imageUri: string): Promise<string> {
  const response = await fetch(imageUri);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = (reader.result as string).split(',')[1];
      resolve(result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function imageUriToBlob(imageUri: string): Promise<Blob> {
  const response = await fetch(imageUri);
  return response.blob();
}

// ─── Provider: Gemini Vision ──────────────────────────────────────────────────

async function classifyViaGemini(imageUri: string): Promise<AiClassificationResult> {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error('EXPO_PUBLIC_GEMINI_API_KEY is not set in .env');

  const base64 = await imageUriToBase64(imageUri);

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  const prompt = `You are a smart waste & product classification AI for a recycling marketplace app.

Analyze the image and respond ONLY with a JSON object in this exact format:
{
  "label": "the single best category name",
  "confidence": 0.95,
  "allLabels": ["label1", "label2", "label3"],
  "suggestedTitle": "Catchy title for the item",
  "suggestedDescription": "A concise and appealing description",
  "estimatedPrice": 50
}

For "waste classification" the valid categories are things like: Paper, Plastic, Metal, Glass, E-Waste, Cardboard, Textile.
For "product classification" the valid categories are things like: Furniture, Electronics, Clothing, Books, Appliances, Others.

If the image looks like a product being sold, please fill in suggestedTitle, suggestedDescription, and a reasonable estimatedPrice (number only, representing RM).

Pick the most appropriate label based on what you see. Do not include any explanation, only the JSON.`;

  const result = await model.generateContent([
    prompt,
    {
      inlineData: {
        mimeType: 'image/jpeg',
        data: base64,
      },
    },
  ]);

  const text = result.response.text().trim();
  // Extract JSON even if Gemini wraps it in markdown code fences
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Gemini returned malformed JSON: ' + text);

  return JSON.parse(jsonMatch[0]);
}

// ─── Provider: OpenRouter Vision ─────────────────────────────────────────────

async function classifyViaOpenRouter(imageUri: string, model: string): Promise<AiClassificationResult> {
  const apiKey = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
  if (!apiKey) throw new Error('EXPO_PUBLIC_OPENROUTER_API_KEY is not set in .env');

  const base64 = await imageUriToBase64(imageUri);
  const dataUrl = `data:image/jpeg;base64,${base64}`;

  const prompt = `You are a smart waste & product classification AI for a recycling marketplace app.

Analyze the image and respond ONLY with a JSON object in this exact format:
{
  "label": "the single best category name",
  "confidence": 0.95,
  "allLabels": ["label1", "label2", "label3"],
  "suggestedTitle": "Catchy title for the item",
  "suggestedDescription": "A concise and appealing description",
  "estimatedPrice": 50
}

Pick the most appropriate label based on what you see. Do not include any explanation, only the JSON.`;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });

  if (!response.ok) throw new Error(`OpenRouter request failed: ${response.statusText}`);
  const json = await response.json();
  const text = json?.choices?.[0]?.message?.content?.trim?.() ?? '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('OpenRouter returned malformed JSON: ' + text);
  return JSON.parse(jsonMatch[0]);
}

// ─── Provider: Mistral Pixtral ───────────────────────────────────────────────

async function classifyViaMistral(imageUri: string, model: string): Promise<AiClassificationResult> {
  const apiKey = process.env.EXPO_PUBLIC_MISTRAL_API_KEY;
  if (!apiKey) throw new Error('EXPO_PUBLIC_MISTRAL_API_KEY is not set in .env');

  const base64 = await imageUriToBase64(imageUri);
  const dataUrl = `data:image/jpeg;base64,${base64}`;

  const prompt = `You are a smart waste & product classification AI for a recycling marketplace app.

Analyze the image and respond ONLY with a JSON object in this exact format:
{
  "label": "the single best category name",
  "confidence": 0.95,
  "allLabels": ["label1", "label2", "label3"],
  "suggestedTitle": "Catchy title for the item",
  "suggestedDescription": "A concise and appealing description",
  "estimatedPrice": 50
}

Pick the most appropriate label based on what you see. Do not include any explanation, only the JSON.`;

  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: dataUrl },
          ],
        },
      ],
    }),
  });

  if (!response.ok) throw new Error(`Mistral request failed: ${response.statusText}`);
  const json = await response.json();
  const text = json?.choices?.[0]?.message?.content?.trim?.() ?? '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Mistral returned malformed JSON: ' + text);
  return JSON.parse(jsonMatch[0]);
}

// ─── Provider: Hugging Face Inference ───────────────────────────────────────

async function classifyViaHuggingFace(imageUri: string, model: string): Promise<AiClassificationResult> {
  const apiKey = process.env.EXPO_PUBLIC_HF_API_KEY;
  if (!apiKey) throw new Error('EXPO_PUBLIC_HF_API_KEY is not set in .env');

  const blob = await imageUriToBlob(imageUri);
  const response = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/octet-stream',
    },
    body: blob,
  });

  if (!response.ok) throw new Error(`Hugging Face request failed: ${response.statusText}`);
  const json = await response.json();

  if (!Array.isArray(json) || json.length === 0) {
    throw new Error('Hugging Face returned no labels');
  }

  const sorted = [...json].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const top = sorted[0];
  const allLabels = sorted.slice(0, 3).map((item: any) => item.label);

  return {
    label: top.label,
    confidence: top.score ?? 0,
    allLabels,
  };
}

// ─── Provider: Custom FastAPI ─────────────────────────────────────────────────

async function classifyViaCustomApi(imageUri: string, apiUrl: string): Promise<AiClassificationResult> {
  const res = await fetch(imageUri);
  const blob = await res.blob();
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  const response = await fetch(`${apiUrl}/classify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_base64: base64 }),
  });

  if (!response.ok) throw new Error('Custom API request failed: ' + response.statusText);

  const json = await response.json();
  // Expected: { material: string, confidence: number }
  return {
    label: json.material || json.label,
    confidence: json.confidence ?? 1.0,
    allLabels: json.allLabels ?? [json.material || json.label],
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Analyzes an image and returns the best material / product category.
 * Automatically reads `geocoding_config.json` ai.activeMode.
 */
export async function analyzeImage(imageUri: string): Promise<AiClassificationResult | AiCompareResult> {
  const aiConfig = (appConfig as any).ai as {
    activeMode: string;
    apiProvider?: string;
    customApiUrl?: string;
    openRouterModel?: string;
    mistralModel?: string;
    hfModel?: string;
  };

  const activeMode = aiConfig?.activeMode || 'api';
  const openRouterModel = aiConfig?.openRouterModel || 'qwen/qwen2.5-vl-72b-instruct';
  const mistralModel = aiConfig?.mistralModel || 'pixtral-12b-2409';
  const hfModel = aiConfig?.hfModel || 'google/vit-base-patch16-224';

  if (activeMode === 'custom' && aiConfig.customApiUrl) {
    return classifyViaCustomApi(imageUri, aiConfig.customApiUrl);
  }

  if (activeMode === 'openrouter') {
    return classifyViaOpenRouter(imageUri, openRouterModel);
  }

  if (activeMode === 'mistral') {
    return classifyViaMistral(imageUri, mistralModel);
  }

  if (activeMode === 'huggingface') {
    return classifyViaHuggingFace(imageUri, hfModel);
  }

  if (activeMode === 'compare') {
    const results = await Promise.allSettled([
      classifyViaGemini(imageUri),
      classifyViaOpenRouter(imageUri, openRouterModel),
      classifyViaHuggingFace(imageUri, hfModel),
      classifyViaMistral(imageUri, mistralModel),
    ]);

    const mapped: AiProviderResult[] = results.map((res, idx) => {
      const provider: AiProviderName = idx === 0
        ? 'gemini'
        : idx === 1
          ? 'openrouter'
          : idx === 2
            ? 'huggingface'
            : 'mistral';
      if (res.status === 'fulfilled') {
        return { provider, result: res.value };
      }
      return { provider, error: res.reason?.message || String(res.reason) };
    });

    const best = mapped
      .filter((item) => item.result)
      .sort((a, b) => (b.result?.confidence ?? 0) - (a.result?.confidence ?? 0))[0];

    return {
      mode: 'compare',
      results: mapped,
      best: best?.result,
      bestProvider: best?.provider,
    };
  }

  // Default: Gemini
  return classifyViaGemini(imageUri);
}

export function pickBestCompareResult(value: AiClassificationResult | AiCompareResult): AiClassificationResult {
  if (!isCompareResult(value)) return value;
  if (value.best) return value.best;
  const first = value.results.find((item) => item.result)?.result;
  if (first) return first;
  throw new Error('No successful results returned from compare mode.');
}
