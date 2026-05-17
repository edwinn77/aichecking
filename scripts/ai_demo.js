const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const envPath = path.join(__dirname, '../.env');
if (!fs.existsSync(envPath)) {
  console.error('❌ Could not find .env file. Make sure it exists in the root FYP-Expo folder.');
  process.exit(1);
}

function parseEnvFile(filePath) {
  const env = {};
  fs.readFileSync(filePath, 'utf8').split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const idx = trimmed.indexOf('=');
    if (idx === -1) return;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    env[key] = value;
  });
  return env;
}

function normalizeLabel(value) {
  return String(value || '').trim().toLowerCase();
}

function formatCost(value) {
  if (!value) return 'TBD';
  if (/^\d+(\.\d+)?$/.test(value)) return `$${value}`;
  return value;
}

function formatLatency(ms) {
  return typeof ms === 'number' ? `${Math.round(ms)} ms` : '--';
}

function formatConfidence(value) {
  return typeof value === 'number' ? `${(value * 100).toFixed(1)}%` : '--';
}

function truncate(text, maxLen) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen)}...`;
}

function parseJsonFromText(text) {
  const rawText = String(text || '').trim();
  const cleanedText = rawText
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();

  const start = cleanedText.indexOf('{');
  if (start === -1) throw new Error('Malformed JSON');

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < cleanedText.length; index += 1) {
    const char = cleanedText[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{') {
      depth += 1;
      continue;
    }

    if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        const jsonText = cleanedText.slice(start, index + 1);
        return JSON.parse(jsonText);
      }
    }
  }

  throw new Error('Malformed JSON');
}

const env = parseEnvFile(envPath);
const geminiKey = env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const openRouterKey = env.EXPO_PUBLIC_OPENROUTER_API_KEY || '';
const hfKey = env.EXPO_PUBLIC_HF_API_KEY || '';
const mistralKey = env.EXPO_PUBLIC_MISTRAL_API_KEY || '';

if (!geminiKey) {
  console.error('❌ EXPO_PUBLIC_GEMINI_API_KEY is missing from .env');
  process.exit(1);
}

const geminiModelName = 'gemini-2.5-flash';
const openRouterModel = 'qwen/qwen2.5-vl-72b-instruct';
const mistralModel = 'pixtral-12b-2409';
const hfModel = 'google/vit-base-patch16-224';

const providerModels = {
  Gemini: geminiModelName,
  OpenRouter: openRouterModel,
  Mistral: mistralModel,
  HuggingFace: hfModel
};

const costPer1k = {
  Gemini: env.EXPO_PUBLIC_GEMINI_COST_PER_1K || 'TBD',
  OpenRouter: env.EXPO_PUBLIC_OPENROUTER_COST_PER_1K || 'TBD',
  Mistral: env.EXPO_PUBLIC_MISTRAL_COST_PER_1K || 'TBD',
  HuggingFace: env.EXPO_PUBLIC_HF_COST_PER_1K || '0 (free/self-hosted)'
};

const genAI = new GoogleGenerativeAI(geminiKey);
const geminiModel = genAI.getGenerativeModel({ model: geminiModelName });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function askQuestion(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function withTiming(fn) {
  const start = Date.now();
  try {
    const data = await fn();
    return { data, latencyMs: Date.now() - start };
  } catch (err) {
    return { error: err?.message || String(err), latencyMs: Date.now() - start };
  }
}

function renderProviderRows(results, groundTruth, options = {}) {
  const { showMismatch } = options;
  const rows = [];

  if (groundTruth) {
    rows.push(`
      <div class="provider-row ground-truth">
        <div class="provider-name">Ground Truth</div>
        <div class="provider-label">${groundTruth}</div>
        <div class="provider-latency">--</div>
        <div class="provider-conf">--</div>
      </div>
    `);
  }

  results.forEach(r => {
    if (r.error) {
      rows.push(`
        <div class="provider-row">
          <div class="provider-name">${r.provider}</div>
          <div class="provider-error">${r.error}</div>
          <div class="provider-latency">${formatLatency(r.latencyMs)}</div>
          <div class="provider-conf">--</div>
        </div>
      `);
      return;
    }

    const label = r.data?.label || 'Unknown';
    const mismatch = showMismatch && groundTruth && normalizeLabel(label) !== normalizeLabel(groundTruth);
    rows.push(`
      <div class="provider-row ${mismatch ? 'mismatch' : ''}">
        <div class="provider-name">${r.provider}</div>
        <div class="provider-label">${label}</div>
        <div class="provider-latency">${formatLatency(r.latencyMs)}</div>
        <div class="provider-conf">${formatConfidence(r.data?.confidence)}</div>
      </div>
    `);
  });

  return rows.join('');
}

async function runDemo() {
  console.log('\n===========================================');
  console.log('🤖 2R Eco-Market AI Recognition Demo');
  console.log('===========================================\n');

  const folderPath = path.join(__dirname, 'demo_images');
  if (!fs.existsSync(folderPath)) {
    fs.mkdirSync(folderPath);
    console.log(`📁 Created folder at: ${folderPath}`);
    console.log(`⚠️  Please put up to 10 images (.jpg/.png) inside the 'scripts/demo_images' folder.\n`);
    rl.close();
    return;
  }

  const files = fs.readdirSync(folderPath).filter(f => /\.(jpg|jpeg|png)$/i.test(f));
  if (files.length === 0) {
    console.log(`⚠️  No images found in 'scripts/demo_images'. Please add some and run again.\n`);
    rl.close();
    return;
  }

  console.log('What type of items are you classifying?');
  console.log('  1. ♻️  Waste (Paper, Plastic, E-Waste, etc.)');
  console.log('  2. 🛒 Marketplace Items (Electronics, Furniture, etc.)');
  
  const answer = await askQuestion('\nEnter 1 or 2: ');
  rl.close();

  const isMarketplace = answer.trim() === '2';
  const modeName = isMarketplace ? 'Marketplace Product' : 'Waste';
  console.log(`\nStarting AI analysis for ${files.length} images as [${modeName}]...\n`);

  const groundTruthPath = path.join(__dirname, 'demo_ground_truth.json');
  let groundTruthMap = {};
  let createdGroundTruthTemplate = false;

  if (fs.existsSync(groundTruthPath)) {
    try {
      groundTruthMap = JSON.parse(fs.readFileSync(groundTruthPath, 'utf8')) || {};
    } catch (err) {
      console.warn('⚠️  Could not parse demo_ground_truth.json. Ground truth matching will be skipped.');
      groundTruthMap = {};
    }
  } else {
    const template = {};
    files.forEach(file => {
      template[file] = '';
    });
    fs.writeFileSync(groundTruthPath, JSON.stringify(template, null, 2));
    groundTruthMap = template;
    createdGroundTruthTemplate = true;
    console.log('📄 Created demo_ground_truth.json. Fill labels to enable ground truth comparison.');
  }

  const prompt = `You are a smart waste & product classification AI for a recycling marketplace app.

Analyze the image and respond ONLY with a JSON object in this exact format:
{
  "label": "Category - Object",
  "confidence": 0.95,
  "suggestedTitle": "Catchy title for the item",
  "suggestedDescription": "A concise and appealing description",
  "estimatedPrice": 50
}

For "waste classification" the valid categories are: Paper, Plastic, Metal, Glass, E-Waste, Cardboard, Textile, Others.
For "product classification" the valid categories are: Furniture, Electronics, Clothing, Books, Appliances, Others.

Target Context is: ${modeName}

The label must be in the format "<Category> - <Object>", where <Category> is from the valid list above and <Object> is the item type (e.g., "Metal - Beverage Can", "Electronics - Laptop").

If Target Context is "Marketplace Product", please fill in suggestedTitle, suggestedDescription, and a reasonable estimatedPrice (number only, representing RM).
If Target Context is "Waste", leave suggestedTitle, description, and price empty or generic.

Pick the most appropriate label based on what you see. Do not include any explanation, only the JSON.`;

  const providerStats = {
    Gemini: { latencyTotal: 0, latencyCount: 0, correct: 0, compared: 0 },
    OpenRouter: { latencyTotal: 0, latencyCount: 0, correct: 0, compared: 0 },
    HuggingFace: { latencyTotal: 0, latencyCount: 0, correct: 0, compared: 0 },
    Mistral: { latencyTotal: 0, latencyCount: 0, correct: 0, compared: 0 }
  };

  const cards = [];

  async function runProviders(promptText, mimeType, base64Data) {
    const dataUrl = `data:${mimeType};base64,${base64Data}`;
    const results = [];

    const geminiResult = await withTiming(async () => {
      const result = await geminiModel.generateContent([ promptText, { inlineData: { mimeType, data: base64Data } } ]);
      const text = result.response.text().trim();
      return parseJsonFromText(text);
    });
    results.push({ provider: 'Gemini', ...geminiResult });

    if (openRouterKey) {
      const openRouterResult = await withTiming(async () => {
        const basePayload = {
          model: openRouterModel,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: promptText },
                { type: 'image_url', image_url: { url: dataUrl } }
              ]
            }
          ]
        };

        const callOpenRouter = async payload => {
          const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${openRouterKey}`
            },
            body: JSON.stringify(payload)
          });

          if (!res.ok) {
            const bodyText = await res.text();
            throw new Error(`HTTP ${res.status}${bodyText ? `: ${truncate(bodyText, 200)}` : ''}`);
          }
          return res.json();
        };

        let orJson;
        try {
          orJson = await callOpenRouter(basePayload);
        } catch (err) {
          const message = err?.message || '';
          if (String(message).includes('HTTP 400')) {
            const retryPayload = {
              model: openRouterModel,
              messages: [
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: promptText },
                    { type: 'image_url', image_url: dataUrl }
                  ]
                }
              ]
            };
            orJson = await callOpenRouter(retryPayload);
          } else {
            throw err;
          }
        }

        const orText = orJson?.choices?.[0]?.message?.content?.trim?.() ?? '';
        return parseJsonFromText(orText);
      });
      results.push({ provider: 'OpenRouter', ...openRouterResult });
    } else {
      results.push({ provider: 'OpenRouter', error: 'Missing API key' });
    }

    if (hfKey) {
      const hfResult = await withTiming(async () => {
        const res = await fetch(`https://router.huggingface.co/hf-inference/models/${hfModel}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${hfKey}`,
            'Content-Type': 'application/octet-stream'
          },
          body: Buffer.from(base64Data, 'base64')
        });

        if (!res.ok) {
          const bodyText = await res.text();
          throw new Error(`HTTP ${res.status}${bodyText ? `: ${truncate(bodyText, 200)}` : ''}`);
        }

        const hfJson = await res.json();
        if (hfJson?.error) throw new Error(hfJson.error);
        if (!Array.isArray(hfJson) || hfJson.length === 0) throw new Error('No labels');
        const sorted = [...hfJson].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
        const top = sorted[0];
        return { label: top.label, confidence: top.score ?? 0 };
      });
      results.push({ provider: 'HuggingFace', ...hfResult });
    } else {
      results.push({ provider: 'HuggingFace', error: 'Missing API key' });
    }

    if (mistralKey) {
      const mistralResult = await withTiming(async () => {
        const res = await fetch('https://api.mistral.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mistralKey}`
          },
          body: JSON.stringify({
            model: mistralModel,
            messages: [
              {
                role: 'user',
                content: [
                  { type: 'text', text: promptText },
                  { type: 'image_url', image_url: dataUrl }
                ]
              }
            ]
          })
        });

        if (!res.ok) {
          const bodyText = await res.text();
          throw new Error(`HTTP ${res.status}${bodyText ? `: ${truncate(bodyText, 200)}` : ''}`);
        }

        const miJson = await res.json();
        const miText = miJson?.choices?.[0]?.message?.content?.trim?.() ?? '';
        return parseJsonFromText(miText);
      });
      results.push({ provider: 'Mistral', ...mistralResult });
    } else {
      results.push({ provider: 'Mistral', error: 'Missing API key' });
    }

    return results;
  }

  for (let i = 0; i < files.length; i++) {
    const fileName = files[i];
    const filePath = path.join(folderPath, fileName);
    console.log(`[${i + 1}/${files.length}] Scanning image: ${fileName}...`);

    try {
      const mimeType = fileName.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      const base64Data = fs.readFileSync(filePath).toString('base64');
      const groundTruth = groundTruthMap[fileName] || groundTruthMap[path.parse(fileName).name] || '';

      const results = await runProviders(prompt, mimeType, base64Data);

      results.forEach(r => {
        const stats = providerStats[r.provider];
        if (!stats) return;
        if (typeof r.latencyMs === 'number') {
          stats.latencyTotal += r.latencyMs;
          stats.latencyCount += 1;
        }
        if (groundTruth && r.data?.label) {
          stats.compared += 1;
          if (normalizeLabel(r.data.label) === normalizeLabel(groundTruth)) {
            stats.correct += 1;
          }
        }
      });

      const best = results
        .filter(r => r.data && typeof r.data.confidence === 'number')
        .sort((a, b) => (b.data.confidence ?? 0) - (a.data.confidence ?? 0))[0];

      const data = best?.data || results.find(r => r.data)?.data || { label: 'Unknown', confidence: 0 };
      const priceText = data.estimatedPrice ? `RM ${data.estimatedPrice}` : 'N/A';
      const title = data.suggestedTitle || (isMarketplace ? 'Unknown Product' : 'Waste Item');
      const desc = data.suggestedDescription || 'No description provided by AI.';

      const promptSection = `
        <div class="prompt-title">Standardized Output (Category + Object)</div>
        ${renderProviderRows(results, groundTruth, { showMismatch: true })}
      `;

      cards.push(`
        <div class="card">
          <div class="img-container">
            <img src="data:${mimeType};base64,${base64Data}" alt="Analyzed image">
          </div>
          <div class="content">
            <span class="category-badge">${data.label}</span>
            <h2 class="title">${title}</h2>
            <p class="desc">${desc}</p>
            <div class="provider-block">
              ${promptSection}
            </div>
            <div class="footer">
              <span class="price">${priceText}</span>
              <span class="confidence">Confidence: ${formatConfidence(data.confidence)}</span>
            </div>
          </div>
        </div>
      `);

      if (i < files.length - 1) await new Promise(res => setTimeout(res, 2500));
    } catch (err) {
      console.error(`   ❌ Failed to process ${fileName}:`, err.message);
    }
  }

  const summaryRows = Object.keys(providerStats).map(provider => {
    const stats = providerStats[provider];
    const avgLatency = stats.latencyCount ? Math.round(stats.latencyTotal / stats.latencyCount) : '--';
    const accuracy = stats.compared
      ? `${stats.correct}/${stats.compared} (${((stats.correct / stats.compared) * 100).toFixed(0)}%)`
      : 'N/A';
    return `
      <tr>
        <td>${provider}</td>
        <td>${providerModels[provider] || '--'}</td>
        <td>${avgLatency}</td>
        <td>${accuracy}</td>
        <td>${formatCost(costPer1k[provider])}</td>
      </tr>
    `;
  }).join('');

  const summaryNotes = [
    createdGroundTruthTemplate ? 'Ground truth template created. Fill labels to enable accuracy scoring.' : ''
  ].filter(Boolean).map(note => `<div class="summary-note">${note}</div>`).join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>2R AI Demo Report</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #f9faf4; color: #1a1c19; padding: 40px; margin: 0; }
        .header { text-align: center; margin-bottom: 28px; }
        h1 { color: #3e683e; font-size: 32px; margin-bottom: 8px; }
        h2 { font-size: 18px; margin: 0 0 12px 0; color: #1a1c19; }
        .subtitle { color: #434741; font-size: 16px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; margin-bottom: 32px; }
        .summary-card { background: #ffffff; border: 1px solid rgba(194,200,190,0.3); border-radius: 14px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
        .summary-table { width: 100%; border-collapse: collapse; font-size: 12px; }
        .summary-table th, .summary-table td { text-align: left; padding: 6px 4px; border-bottom: 1px dashed rgba(194,200,190,0.4); }
        .summary-table th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #73796e; }
        .summary-note { margin-top: 8px; font-size: 12px; color: #73796e; }
        .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(400px, 1fr)); gap: 24px; }
        .card { background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); border: 1px solid rgba(194,200,190,0.2); display: flex; flex-direction: column; }
        .img-container { height: 250px; background: #e2e5de; overflow: hidden; display: flex; align-items: center; justify-content: center; }
        .img-container img { width: 100%; height: 100%; object-fit: cover; }
        .content { padding: 20px; flex: 1; display: flex; flex-direction: column; }
        .category-badge { display: inline-block; background: #3e683e; color: white; padding: 4px 12px; border-radius: 12px; font-weight: bold; font-size: 14px; text-transform: uppercase; margin-bottom: 12px; align-self: flex-start; }
        .title { font-size: 20px; font-weight: bold; margin: 0 0 8px 0; }
        .desc { color: #434741; font-size: 14px; margin: 0 0 16px 0; line-height: 1.5; flex: 1; }
        .provider-block { margin-bottom: 12px; }
        .prompt-title { margin: 10px 0 6px 0; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #73796e; font-weight: 700; }
        .footer { display: flex; justify-content: space-between; align-items: center; padding-top: 16px; border-top: 1px solid rgba(194,200,190,0.3); }
        .price { font-size: 18px; font-weight: bold; color: #f59e0b; }
        .confidence { font-size: 12px; color: #73796e; }
        .provider-row { display: grid; grid-template-columns: 110px 1fr 90px 80px; gap: 8px; align-items: center; font-size: 12px; padding: 6px 0; border-bottom: 1px dashed rgba(194,200,190,0.4); }
        .provider-row:last-child { border-bottom: none; }
        .provider-name { font-weight: 700; color: #1a1c19; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; }
        .provider-label { color: #1a1c19; font-weight: 600; }
        .provider-latency { color: #73796e; text-align: right; }
        .provider-conf { color: #73796e; text-align: right; }
        .provider-error { color: #b91c1c; font-weight: 600; }
        .ground-truth { background: #f0f7ea; border-left: 3px solid #3e683e; padding-left: 6px; }
        .mismatch { background: #fff1f2; border-left: 3px solid #ef4444; padding-left: 6px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>2R Eco-Market AI Analysis</h1>
        <div class="subtitle">Context: <b>${modeName}</b> | Images Analyzed: <b>${files.length}</b></div>
      </div>
      <div class="summary">
        <div class="summary-card">
          <h2>Provider Summary</h2>
          <table class="summary-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Model</th>
                <th>Avg Latency (ms)</th>
                <th>Accuracy</th>
                <th>Cost / 1k</th>
              </tr>
            </thead>
            <tbody>
              ${summaryRows}
            </tbody>
          </table>
          ${summaryNotes}
        </div>
      </div>
      <div class="grid">
        ${cards.join('')}
      </div>
    </body>
    </html>
  `;

  const reportPath = path.join(__dirname, 'demo_report.html');
  fs.writeFileSync(reportPath, htmlContent);

  console.log('\n🎉 Processing Complete!');
  console.log('✅ A beautiful HTML report has been generated at:');
  console.log(`   👉 ${reportPath}`);
  console.log('   Double click that file to view all images and AI results side-by-side in your browser!\n');
}

runDemo();