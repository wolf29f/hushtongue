/** readBase64 reads the file in base64, the encoding the import API expects. */
export async function readBase64(file: File): Promise<string> {
  let binary = "";
  for (const byte of new Uint8Array(await file.arrayBuffer())) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
