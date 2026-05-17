import { ExpoRequest, ExpoResponse } from 'expo-router/server';
import fs from 'fs';
import path from 'path';

export async function POST(req: ExpoRequest) {
  try {
    const body = await req.json();
    
    // Create logs directory
    const logsDir = path.join('C:', 'Users', 'user', 'Documents', 'FYP', 'FYP-Expo', 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    // Format date YYYY-MM-DD
    const date = new Date();
    const dateStr = date.toISOString().split('T')[0];
    const logFilePath = path.join(logsDir, `${dateStr}.txt`);

    // Log message
    const logMessage = `[${date.toISOString()}] [${body.level || 'ERROR'}] [${body.source || 'SYSTEM'}] ${body.message}\nDetails: ${JSON.stringify(body.details || {})}\n\n`;

    fs.appendFileSync(logFilePath, logMessage, 'utf8');

    return ExpoResponse.json({ success: true });
  } catch (err: any) {
    console.error('Failed to write log file:', err);
    return ExpoResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
