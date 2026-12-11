try {
  const response = await fetch('http://127.0.0.1:4000/api/v1/health', { signal: AbortSignal.timeout(2000) });
  const body = await response.json();
  process.exitCode = response.ok && body.service === 'nhatlee-api' ? 0 : 1;
} catch { process.exitCode = 1; }
