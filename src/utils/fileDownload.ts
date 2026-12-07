interface AndroidBridgeWindow extends Window {
  TaraAndroidBridge?: {
    saveFileBase64?: (filename: string, mimeType: string, base64Data: string) => void;
  };
  __taraHandleBack?: () => boolean;
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const w = window as AndroidBridgeWindow;
  if (w.TaraAndroidBridge?.saveFileBase64) {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx !== -1 && w.TaraAndroidBridge?.saveFileBase64) {
        w.TaraAndroidBridge.saveFileBase64(
          filename,
          blob.type || 'application/octet-stream',
          result.slice(commaIdx + 1)
        );
      }
    };
    reader.readAsDataURL(blob);
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10000);
}
