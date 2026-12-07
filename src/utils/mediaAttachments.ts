export interface MediaAttachmentItem {
  url: string;
  name?: string;
}

/**
 * Μέγιστο μέγεθος (2.5 MB) για μη-εικόνες (PDF, Word, κείμενα κ.λπ.)
 * ώστε να αποφεύγεται η υπερφόρτωση της βάσης δεδομένων.
 */
export const MAX_DOCUMENT_SIZE_BYTES = 2.5 * 1024 * 1024;

export function isEmbeddableVideoOrDrive(url: string): boolean {
  return (
    url.includes('youtube.com') ||
    url.includes('youtu.be') ||
    url.includes('video.sch.gr') ||
    url.includes('drive.google.com')
  );
}

export function isImageDataOrUrl(url?: string | null): boolean {
  if (!url) return false;
  if (url.startsWith('data:image/')) return true;
  if (isEmbeddableVideoOrDrive(url)) return false;
  return /\.(jpg|jpeg|png|webp|gif|svg)(\?.*)?$/i.test(url) || url.includes('unsplash.com');
}

export function isDocDataUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith('data:application/') || url.startsWith('data:text/');
}

export function getDocDownloadName(
  title: string,
  dataUrl: string,
  customName?: string,
  fallbackBase = 'document'
): string {
  if (customName && customName.trim()) return customName.trim();
  const safeBase = title.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 50) || fallbackBase;
  if (dataUrl.startsWith('data:application/pdf')) return `${safeBase}.pdf`;
  if (dataUrl.startsWith('data:text/plain')) return `${safeBase}.txt`;
  if (dataUrl.includes('wordprocessingml')) return `${safeBase}.docx`;
  if (dataUrl.startsWith('data:application/msword')) return `${safeBase}.doc`;
  if (dataUrl.includes('opendocument.text')) return `${safeBase}.odt`;
  return safeBase;
}

export function parseMediaItems(mediaUrl?: string | null): MediaAttachmentItem[] {
  if (!mediaUrl || !mediaUrl.trim()) return [];
  const trimmed = mediaUrl.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item): MediaAttachmentItem | null => {
            if (typeof item === 'string' && item.trim()) {
              return { url: item.trim() };
            }
            if (item && typeof item === 'object' && typeof item.url === 'string' && item.url.trim()) {
              return {
                url: item.url.trim(),
                name: typeof item.name === 'string' ? item.name : undefined,
              };
            }
            return null;
          })
          .filter((item): item is MediaAttachmentItem => item !== null);
      }
    } catch {
      // Fallback to single string if JSON parse fails
    }
  }
  return [{ url: trimmed }];
}

export function serializeMediaItems(items: MediaAttachmentItem[]): string | null {
  const valid = items
    .map(item => ({
      url: item.url.trim(),
      ...(item.name ? { name: item.name } : {}),
    }))
    .filter(item => item.url.length > 0);

  if (valid.length === 0) return null;
  if (valid.length === 1 && !valid[0].name) {
    return valid[0].url;
  }
  return JSON.stringify(valid);
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
