import type { RequestHandler } from './$types';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, uploadImageBytes } from '#lib/server/artifacts.ts';
import { getEnv } from '#lib/server/cf-env.ts';

function sanitizeAltText(filename: string): string {
  return (
    filename
      .replace(/\.[^.]+$/, '')
      .replace(/[\r\n[\]]+/g, ' ')
      .trim() || 'image'
  );
}

export const POST: RequestHandler = async ({ request, url }) => {
  const { DB: db, IMAGES: images } = getEnv();
  if (!db || !images) {
    return Response.json(
      { error: 'Storage bindings (DB, IMAGES) are not configured.' },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: 'Expected multipart/form-data request.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return Response.json({ error: 'Missing image file in "file" field.' }, { status: 400 });
  }

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return Response.json(
      {
        error: `Unsupported image type "${file.type || 'unknown'}". Allowed: ${ALLOWED_IMAGE_TYPES.join(', ')}`
      },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return Response.json({ error: 'Image file cannot be empty.' }, { status: 400 });
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return Response.json(
      {
        error: `Image exceeds maximum allowed size of ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))} MiB.`
      },
      { status: 400 }
    );
  }

  const rawArtifactId = formData.get('artifact_id');
  const artifactId =
    typeof rawArtifactId === 'string' && rawArtifactId.trim() ? rawArtifactId.trim() : undefined;

  try {
    const bytes = await file.arrayBuffer();
    const record = await uploadImageBytes(db, images, url.origin, {
      bytes,
      content_type: file.type,
      filename: file.name || undefined,
      artifact_id: artifactId
    });

    const alt = sanitizeAltText(record.filename);
    const markdown = `![${alt}](${record.path})`;

    return Response.json(
      {
        key: record.key,
        path: record.path,
        url: record.url,
        filename: record.filename,
        markdown
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to upload image.';
    return Response.json({ error: message }, { status: 400 });
  }
};
