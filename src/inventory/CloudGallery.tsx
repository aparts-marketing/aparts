import {
  useEffect,
  useState,
  useRef,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useOffline } from "../offline/Offline";
import { X, Camera, ZoomIn, ZoomOut } from "lucide-react";
import { getSupabaseClient } from "../supabase/client";
import { PhotoCropEditor } from "../products/PhotoCropEditor";
import {
  processProductPhotoFile,
  cropPhotoBlob,
} from "../products/ImageCompressionService";
import type { Product } from "./CloudDetails";

type ImageItem = {
  id: string;
  blob?: Blob;
  uploaded?: boolean;
  fingerprint?: string;
};
function originals(p?: Product): ImageItem[] {
  return [...(p?.photos ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((photo) => ({ id: photo.object_key, uploaded: true }));
}
async function readImage(item: ImageItem) {
  if (item.blob) return item.blob;
  const { data, error } = await getSupabaseClient()!
    .storage.from("aparts-products")
    .download(item.id);
  if (error || !data) throw Error("Photo unavailable");
  return data;
}
function Preview({
  item,
  name,
  zoom = false,
}: {
  item: ImageItem;
  name: string;
  zoom?: boolean;
}) {
  const local = useOffline()?.cached?.queue.find((q) => q.files?.[item.id])
    ?.files?.[item.id];
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true,
      src = "";
    if (local) {
      setUrl(local);
      return;
    }
    readImage(item)
      .then((blob) => {
        if (active) {
          src = URL.createObjectURL(blob);
          setUrl(src);
        }
      })
      .catch(() => {
        if (active) setUrl("failed");
      });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [item.id, local]);
  if (url === "failed") return <span className="text-xs">Unavailable</span>;
  return url ? (
    <img
      src={url}
      alt={name}
      className={zoom ? "w-[200%] max-w-none" : "size-full object-contain"}
    />
  ) : (
    <span className="text-xs">Loading…</span>
  );
}
export function GalleryView({ p }: { p: Product }) {
  const items = originals(p);
  const [index, choose] = useState(0);
  const [zoom, setZoom] = useState(false);
  if (!items.length) return <p>Photo unavailable</p>;
  return (
    <div>
      <button
        type="button"
        aria-label={zoom ? "Zoom out" : "Zoom in"}
        className="relative block w-full rounded-2xl bg-slate-50"
        onClick={() => setZoom(!zoom)}
      >
        <div className={zoom ? "h-72 overflow-auto" : "h-48 overflow-hidden"}>
          <Preview
            key={items[index].id}
            item={items[index]}
            name={p.name}
            zoom={zoom}
          />
        </div>
        <span className="absolute bottom-2 right-2 rounded-full bg-white p-2 shadow">
          {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
        </span>
      </button>
      {items.length > 1 && (
        <div className="flex gap-2 overflow-auto py-2">
          {items.map((item, i) => (
            <button
              type="button"
              key={item.id}
              className="size-14 shrink-0 rounded-lg border-2 aria-pressed:border-teal-700"
              aria-pressed={index === i}
              onClick={() => {
                choose(i);
                setZoom(false);
              }}
            >
              <Preview item={item} name={"Photo " + (i + 1)} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export type GalleryRef = {
  addFiles: (files: File[]) => Promise<void>;
  upload: (files?: Record<string, string>) => Promise<string[]>;
};
export const GalleryEditor = forwardRef<
  GalleryRef,
  {
    product?: Product;
    actor: string;
    container?: HTMLElement | null;
    chatCount?: (count: number) => void;
    onBusy: (busy: boolean) => void;
  }
>(function GalleryEditor(
  { product, actor, container, onBusy, chatCount },
  ref,
) {
  const [items, setItems] = useState(() => originals(product));
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(0);
  const [crop, setCrop] = useState<{
    id: string;
    processedUrl: string;
    processedWidth: number;
    processedHeight: number;
    blob: Blob;
  } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const selected = items[current];
  useEffect(() => {
    chatCount?.(items.length);
  }, [items.length, chatCount]);
  useEffect(
    () => () => {
      if (crop) URL.revokeObjectURL(crop.processedUrl);
    },
    [crop],
  );
  useImperativeHandle(
    ref,
    () => ({
      addFiles: add,
      async upload(files) {
        if (!items.length) throw Error("Choose a product photo.");
        const keys: string[] = [];
        for (const item of items) {
          const path = item.blob ? actor + "/" + item.id : item.id;
          if (!item.uploaded && item.blob) {
            if (item.blob.size > 2097152)
              throw Error("Photo too large. Crop or replace it.");
            if (files) {
              const blob = item.blob;
              files[path] = await new Promise<string>((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result));
                r.onerror = () => reject(Error("Unable to read photo."));
                r.readAsDataURL(blob);
              });
              keys.push(path);
              continue;
            }
            const { error } = await getSupabaseClient()!
              .storage.from("aparts-products")
              .upload(path, item.blob, {
                contentType: item.blob.type,
                upsert: false,
              });
            if (error && error.statusCode !== "409")
              throw Error(
                "Photo upload failed. Check your connection and retry.",
              );
            item.uploaded = true;
          }
          keys.push(path);
        }
        return keys;
      },
    }),
    [items, actor],
  );
  async function add(files: File[], replace = false) {
    if (!files.length) return;
    setError("");
    onBusy(true);
    try {
      const next = [...items];
      for (const file of files) {
        const data = await processProductPhotoFile(file);
        if (next.some((x) => x.fingerprint === data.fingerprint))
          throw Error("This photo has already been selected.");
        const item = {
          id: crypto.randomUUID(),
          blob: data.processedBlob,
          fingerprint: data.fingerprint,
        };
        if (replace) next[current] = item;
        else next.push(item);
      }
      setItems(next);
      if (!replace) setCurrent(next.length - 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Choose a valid image.");
    } finally {
      onBusy(false);
    }
  }
  async function openCrop() {
    setError("");
    onBusy(true);
    try {
      const blob = await readImage(selected);
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.src = url;
      try {
        await image.decode();
      } catch {
        URL.revokeObjectURL(url);
        throw Error();
      }
      setCrop({
        id: selected.id,
        processedUrl: url,
        processedWidth: image.naturalWidth,
        processedHeight: image.naturalHeight,
        blob,
      });
    } catch {
      setError("Could not open this photo.");
    } finally {
      onBusy(false);
    }
  }
  if (chatCount)
    return (
      <>
        {items.length > 0 && (
          <div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-tr-sm bg-teal-100 p-1.5 shadow-sm">
            <div
              className={
                items.length > 1 ? "grid grid-cols-2 gap-1" : "grid grid-cols-1"
              }
            >
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="relative grid aspect-square w-full max-w-44 place-items-center overflow-hidden rounded-xl bg-white"
                >
                  <Preview item={item} name={"Product photo " + (index + 1)} />
                  <button
                    type="button"
                    aria-label={"Remove photo " + (index + 1)}
                    className="absolute right-0 top-0 grid size-11 place-items-center"
                    onClick={() => setItems(items.filter((i) => i !== item))}
                  >
                    <X
                      size={24}
                      className="rounded-full bg-slate-900/75 p-1 text-white"
                    />
                  </button>
                </div>
              ))}
            </div>
            <p className="px-2 pt-1 text-right text-xs font-medium text-teal-900">
              {items.length} {items.length === 1 ? "photo" : "photos"} · One
              product
            </p>
          </div>
        )}
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
      </>
    );
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">Product photos</h3>
        <span className="text-xs text-slate-500">
          {items.length ? items.length + " selected" : "Required"}
        </span>
      </div>
      <label className="relative flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-600 bg-teal-50 text-teal-800">
        <Camera size={18} />
        {items.length ? "Add photos" : "Choose photos"}
        <input
          aria-label="Product photo"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="absolute inset-0 w-full opacity-0"
          onChange={(e) => {
            void add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>
      <input
        type="file"
        ref={fileInput}
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          void add(Array.from(e.target.files ?? []), true);
          e.target.value = "";
        }}
      />
      {selected && (
        <>
          <div className="flex gap-2 overflow-x-auto">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={i === current}
                onClick={() => setCurrent(i)}
                className="shrink-0 rounded-xl border-2 aria-pressed:border-teal-700 p-1 text-xs"
              >
                <div className="size-16">
                  <Preview item={item} name={"Photo " + (i + 1)} />
                </div>
                {i === 0 ? "Main" : "Photo " + (i + 1)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[13px] font-semibold text-teal-800 [&_button]:rounded-lg [&_button]:bg-slate-50">
            <button type="button" className="min-h-11" onClick={openCrop}>
              Crop
            </button>
            <button
              type="button"
              className="min-h-11"
              onClick={() => fileInput.current?.click()}
            >
              Replace
            </button>
            {current > 0 && (
              <button
                type="button"
                className="min-h-11"
                onClick={() => {
                  setItems([selected, ...items.filter((x) => x !== selected)]);
                  setCurrent(0);
                }}
              >
                Set as main
              </button>
            )}
            {items.length > 1 && (
              <button
                type="button"
                className="min-h-11 text-red-700"
                onClick={() => {
                  setItems(items.filter((x) => x !== selected));
                  setCurrent(0);
                }}
              >
                Remove
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <PhotoCropEditor
        container={container}
        open={!!crop}
        photo={crop}
        onCancel={() => setCrop(null)}
        onApply={async (id, rect) => {
          if (!crop) return;
          try {
            const { processedBlob } = await cropPhotoBlob(crop.blob, rect, {
              hasTransparency: crop.blob.type !== "image/jpeg",
            });
            setItems(
              items.map((item) =>
                item.id === id
                  ? { id: crypto.randomUUID(), blob: processedBlob }
                  : item,
              ),
            );
          } catch {
            setError("Crop failed. Please try again.");
          } finally {
            setCrop(null);
          }
        }}
      />
    </section>
  );
});
