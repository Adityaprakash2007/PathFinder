export async function downloadProjectZip(adminToken?: string | null): Promise<void> {
  const candidates = import.meta.env.PROD
    ? ['/api/export-zip']
    : ['/api/export-zip', '/PathFinder_Complete_Project.zip'];

  let validBuffer: ArrayBuffer | null = null;
  let lastError = 'Unable to download ZIP archive.';

  for (const url of candidates) {
    try {
      const headers: Record<string, string> = {};
      if (url === '/api/export-zip' && adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const res = await fetch(url, { cache: 'no-store', headers });
      if (!res.ok) {
        lastError =
          res.status === 401 || res.status === 403
            ? 'Project ZIP export is admin-protected in production. Sign in to Admin Console first.'
            : `Server returned status ${res.status} for ${url}`;
        continue;
      }
      const buf = await res.arrayBuffer();
      const view = new Uint8Array(buf);
      // Verify ZIP magic bytes 'PK' (0x50, 0x4B)
      if (view.length > 100 && view[0] === 0x50 && view[1] === 0x4b) {
        validBuffer = buf;
        break;
      }
      lastError = `Received non-ZIP content from ${url}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error downloading ZIP.';
    }
  }

  if (!validBuffer) {
    throw new Error(lastError);
  }

  const blob = new Blob([validBuffer], { type: 'application/zip' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'PathFinder_Complete_Project.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
}
