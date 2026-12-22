import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_SAVE_BYTES = 2 * 1024 * 1024; // 2 MB

export function createSaveHandler(dataFilePath: string) {
  return (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_SAVE_BYTES) {
        aborted = true;
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'Payload too large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      try {
        const rawBody = Buffer.concat(chunks).toString('utf-8');
        const parsed = JSON.parse(rawBody) as {
          profile?: unknown;
          sections?: unknown;
        };
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !parsed.profile ||
          !Array.isArray(parsed.sections)
        ) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: 'Invalid page config payload' }));
          return;
        }
        const tmpPath = `${dataFilePath}.${process.pid}.${Date.now()}.tmp`;
        try {
          fs.writeFileSync(tmpPath, `${JSON.stringify(parsed, null, 2)}\n`, 'utf-8');
          fs.renameSync(tmpPath, dataFilePath);
        } catch (writeErr) {
          try {
            if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
          } catch {
            // ignore cleanup failure
          }
          throw writeErr;
        }
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to save config',
          }),
        );
      }
    });
  };
}
