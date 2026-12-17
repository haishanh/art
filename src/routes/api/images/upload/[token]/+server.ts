import type { RequestHandler } from './$types';
import { MAX_IMAGE_BYTES, uploadImageBytes } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';
import { consumeImageUploadToken, lookupImageUploadToken } from '#lib/server/image-uploads.ts';

function sanitizeAltText(filename: string): string {
  return (
    filename
      .replace(/\.[^.]+$/, '')
      .replace(/[\r\n[\]]+/g, ' ')
      .trim() || 'image'
  );
}

function parseMime(header: string | null): string | null {
  if (!header) return null;
  const mime = header.split(';', 1)[0].trim().toLowerCase();
  return mime || null;
}

export const PUT: RequestHandler = async ({ params, request, url }) => {
  const { DB: db, IMAGES: images } = getEnv();
  if (!db || !images) {
    return Response.json(
      { error: 'Storage bindings (DB, IMAGES) are not configured.' },
      { status: 500 }
    );
  }

  const token = params.token?.trim();
  if (!token) {
    return Response.json({ error: 'Missing upload token.' }, { status: 400 });
  }

  const existing = await lookupImageUploadToken(db, token);
  if (!existing) {
    return Response.json({ error: 'Invalid upload token.' }, { status: 404 });
  }
  if (existing.used_at) {
    return Response.json({ error: 'Upload token has already been used.' }, { status: 410 });
  }
  if (new Date(existing.expires_at).getTime() <= Date.now()) {
    return Response.json({ error: 'Upload token has expired.' }, { status: 410 });
  }

  const reqMime = parseMime(request.headers.get('content-type'));
  let bytes: ArrayBuffer;
  let filename = existing.filename ?? undefined;

  if (reqMime === 'multipart/form-data') {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: 'Invalid multipart/form-data body.' }, { status: 400 });
    }
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'Missing image file in "file" field.' }, { status: 400 });
    }
    if (file.type && file.type !== existing.content_type) {
      return Response.json(
        {
          error: `Content-Type mismatch: expected "${existing.content_type}", got "${file.type}".`
        },
        { status: 400 }
      );
    }
    if (!filename && file.name) {
      filename = file.name;
    }
    bytes = await file.arrayBuffer();
  } else {
    if (
      reqMime &&
      reqMime !== 'application/octet-stream' &&
      reqMime !== existing.content_type
    ) {
      return Response.json(
        {
          error: `Content-Type mismatch: expected "${existing.content_type}", got "${reqMime}".`
        },
        { status: 400 }
      );
    }
    bytes = await request.arrayBuffer();
  }

  if (bytes.byteLength === 0) {
    return Response.json({ error: 'Image body cannot be empty.' }, { status: 400 });
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return Response.json(
      {
        error: `Image exceeds maximum allowed size of ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))} MiB.`
      },
      { status: 413 }
    );
  }

  // Atomically mark the token as used so concurrent requests cannot reuse it.
  const claimed = await consumeImageUploadToken(db, token);
  if (!claimed) {
    return Response.json({ error: 'Upload token is expired or already used.' }, { status: 410 });
  }

  try {
    const record = await uploadImageBytes(db, images, url.origin, {
      bytes,
      content_type: claimed.content_type,
      filename: filename ?? claimed.filename ?? undefined,
      artifact_id: claimed.artifact_id ?? undefined
    });

    const alt = sanitizeAltText(record.filename);
    const markdown = `![${alt}](${record.path})`;

    return Response.json(
      {
        key: record.key,
        path: record.path,
        url: record.url,
        filename: record.filename,
        content_type: record.content_type,
        size: record.size,
        markdown
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to upload image.';
    return Response.json({ error: message }, { status: 400 });
  }
};
