import { Platform } from 'react-native';

export type UploadFile = {
  uri: string;
  name: string;
  type: string;
};

/**
 * Append a file part to a FormData.
 *
 * On native, react-native's fetch accepts the `{ uri, name, type }` object
 * contract directly. On the web that object is not a valid part, so the
 * resource is fetched and re-attached as a real Blob with a filename.
 */
export async function appendFile(
  form: FormData,
  field: string,
  file: UploadFile,
): Promise<void> {
  if (Platform.OS === 'web') {
    const res = await fetch(file.uri);
    const raw = await (res as Response & { blob: () => Promise<Blob> }).blob();
    const BlobCtor = (globalThis as { Blob?: new (parts?: Blob[], options?: { type?: string }) => Blob }).Blob;
    const blob = BlobCtor ? new BlobCtor([raw], { type: file.type }) : raw;
    form.append(field, blob, file.name);
    return;
  }
  form.append(field, file as unknown as Blob);
}

/**
 * UploadFile from a base64 data URL (react-native-signature-canvas returns
 * one). The data URL is kept verbatim on native; on the web it is fetched and
 * converted so it can be attached as a Blob.
 */
export async function appendDataUrlFile(
  form: FormData,
  field: string,
  dataUrl: string,
  name: string,
  type: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    const res = await fetch(dataUrl);
    const raw = await (res as Response & { blob: () => Promise<Blob> }).blob();
    const BlobCtor = (globalThis as { Blob?: new (parts?: Blob[], options?: { type?: string }) => Blob }).Blob;
    const blob = BlobCtor ? new BlobCtor([raw], { type }) : raw;
    form.append(field, blob, name);
    return;
  }
  form.append(field, { uri: dataUrl, name, type } as unknown as Blob);
}