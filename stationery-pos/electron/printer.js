import { execSync, exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

function getTempDir() {
  const dir = path.join(os.tmpdir(), 'dewmiros-pos-prints');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function listPrinters() {
  try {
    const raw = execSync(
      'powershell -NoLogo -NonInteractive -Command "Get-Printer | Select-Object Name | ConvertTo-Json"',
      { encoding: 'utf8', timeout: 10000 }
    ).trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items
      .filter(p => p && p.Name)
      .map(p => ({ name: p.Name }));
  } catch (err) {
    console.error('listPrinters error:', err.message);
    return [];
  }
}

function sendBytesToPrinter(printerName, buffer) {
  return new Promise((resolve, reject) => {
    const tmpFile = path.join(getTempDir(), `print_${Date.now()}.bin`);
    try {
      fs.writeFileSync(tmpFile, Buffer.from(buffer));
      const psCmd = `powershell -NoLogo -NonInteractive -Command "& { Get-Content -Path '${tmpFile}' -Encoding Byte | Write-Printer -Name '${printerName.replace(/'/g, "''")}' }"`;
      exec(psCmd, { timeout: 30000 }, (err) => {
        try { fs.unlinkSync(tmpFile); } catch (_) {}
        if (err) {
          reject(new Error(`Print failed: ${err.message}`));
        } else {
          resolve(true);
        }
      });
    } catch (err) {
      try { fs.unlinkSync(tmpFile); } catch (_) {}
      reject(err);
    }
  });
}

export async function printRaw(printerName, buffer) {
  if (!printerName) {
    throw new Error('No printer selected');
  }
  await sendBytesToPrinter(printerName, buffer);
}

export async function printTestPage(printerName) {
  const testData = [
    0x1B, 0x40,
    0x1B, 0x61, 0x01,
    0x1D, 0x21, 0x11,
    0x1B, 0x45, 0x01,
    ...textEncoder('DEWMIROS BOOK SHOP'),
    0x1B, 0x45, 0x00,
    0x1B, 0x61, 0x00,
    ...textEncoder('Test Print Page'),
    ...textEncoder('─'.repeat(32)),
    ...textEncoder('Printer: ' + printerName),
    ...textEncoder('Date: ' + new Date().toLocaleString()),
    ...textEncoder('─'.repeat(32)),
    0x1B, 0x61, 0x01,
    ...textEncoder('If you can read this,'),
    ...textEncoder('your printer is working!'),
    0x1B, 0x61, 0x00,
    ...textEncoder('─'.repeat(32)),
    0x1B, 0x64, 0x04,
    0x1D, 0x56, 0x00,
  ];
  await sendBytesToPrinter(printerName, new Uint8Array(testData));
}

function textEncoder(str) {
  return [...Buffer.from(str + '\n', 'utf8')];
}
