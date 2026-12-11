// Hands a file the app made (a CSV export) to the person: the share sheet on phones, which has
// "Save to Files", AirDrop and email; an ordinary download everywhere else.

export async function saveFile(name: string, text: string, type = 'text/csv'): Promise<void> {
  const file = new File([text], name, { type });
  const phone = window.matchMedia('(pointer: coarse)').matches;
  if (phone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      // Closing the share sheet isn't an error. Anything else falls back to a download.
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
