export function detectFileType(file: File): 'pdf' | 'image' | null {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    return 'pdf';
  }
  if (file.type.startsWith('image/')) {
    return 'image';
  }
  return null;
}

export function validateFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 50 * 1024 * 1024; // 50MB
  if (file.size > maxSize) {
    return { valid: false, error: 'File size exceeds 50MB limit.' };
  }
  
  const type = detectFileType(file);
  if (type !== 'pdf') {
    return { valid: false, error: 'Only PDF files are supported currently.' };
  }
  
  return { valid: true };
}
