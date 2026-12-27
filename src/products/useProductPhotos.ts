import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  computeFileFingerprint,
  cropPhotoBlob,
  processProductPhotoFile,
  rotatePhotoBlob,
} from "./ImageCompressionService";
import {
  classifyImageFormat,
  classifyPhotoError,
  hasValidReadyPhoto,
  isDuplicateFingerprint,
  isPhotoProcessingActive,
  nextRotationDegrees,
  PHOTO_ERROR_MESSAGES,
  reconcileMainPhoto,
} from "./photoLogic";
import type {
  NormalizedCropRect,
  PhotoBatchProgress,
  PhotoSourceType,
  ProductPhotoRecord,
  ReadyPhotoPersistenceItem,
} from "./photoTypes";

function createPhotoId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `photo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function revokePhotoUrls(photo: ProductPhotoRecord): void {
  if (photo.processedUrl) {
    URL.revokeObjectURL(photo.processedUrl);
  }
  if (photo.thumbnailUrl) {
    URL.revokeObjectURL(photo.thumbnailUrl);
  }
}

export interface PhotoNotice {
  tone: "warning" | "error";
  message: string;
}

export interface UseProductPhotosResult {
  photos: ProductPhotoRecord[];
  mainPhoto: ProductPhotoRecord | null;
  readyPhotos: ProductPhotoRecord[];
  hasValidPhoto: boolean;
  isProcessing: boolean;
  batchProgress: PhotoBatchProgress | null;
  notice: PhotoNotice | null;
  addFiles: (
    files: FileList | readonly File[],
    sourceType: PhotoSourceType,
  ) => void;
  replacePhoto: (
    photoId: string,
    file: File,
    sourceType: PhotoSourceType,
  ) => Promise<boolean>;
  retryPhoto: (photoId: string) => void;
  removePhoto: (photoId: string) => void;
  setMainPhoto: (photoId: string) => void;
  rotatePhoto: (photoId: string, delta: 90 | -90) => Promise<void>;
  cropPhoto: (photoId: string, cropRect: NormalizedCropRect) => Promise<void>;
  dismissNotice: () => void;
  clearAllPhotos: () => void;
  getReadyPersistenceItems: () => ReadyPhotoPersistenceItem[];
}

/**
 * Memory-safe, sequential product photo management hook (Phase 07.2).
 *
 * - Processes multiple photos strictly sequentially (1 at a time) so low-RAM
 *   Android phones never decode many high-resolution images simultaneously.
 * - Detects exact duplicate files inside the same product form via SHA-256.
 * - Never holds full-res originals in memory after successful processing.
 * - Owns and revokes all temporary blob: object URLs on remove/replace/unmount.
 * - Keeps everything strictly in memory (no Base64 in localStorage, no premature
 *   IndexedDB product writes).
 */
export function useProductPhotos(): UseProductPhotosResult {
  const [photos, setPhotos] = useState<ProductPhotoRecord[]>([]);
  const [batchProgress, setBatchProgress] = useState<PhotoBatchProgress | null>(
    null,
  );
  const [notice, setNotice] = useState<PhotoNotice | null>(null);

  const photosRef = useRef<ProductPhotoRecord[]>([]);
  photosRef.current = photos;

  const orderCounterRef = useRef(0);
  const mountedRef = useRef(true);
  const queueRef = useRef<Array<{ id: string; file: File }>>([]);
  const workerActiveRef = useRef(false);
  const batchRef = useRef<{ completed: number; total: number }>({
    completed: 0,
    total: 0,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      queueRef.current = [];
      for (const photo of photosRef.current) {
        revokePhotoUrls(photo);
      }
    };
  }, []);

  const updatePhotos = useCallback(
    (updater: (prev: ProductPhotoRecord[]) => ProductPhotoRecord[]) => {
      setPhotos((prev) => reconcileMainPhoto(updater(prev)));
    },
    [],
  );

  const processSingleQueuedItem = useCallback(
    async (taskId: string, file: File) => {
      const formatHint = classifyImageFormat(file);
      try {
        const result = await processProductPhotoFile(file);
        if (!mountedRef.current) return;

        // Check if this exact photo was already added/processed before committing URLs.
        const current = photosRef.current;
        const stillExists = current.some((p) => p.id === taskId);
        if (!stillExists) return;

        if (isDuplicateFingerprint(result.fingerprint, current, taskId)) {
          updatePhotos((prev) => prev.filter((p) => p.id !== taskId));
          setNotice({
            tone: "warning",
            message: PHOTO_ERROR_MESSAGES.duplicate,
          });
          return;
        }

        const processedUrl = URL.createObjectURL(result.processedBlob);
        const thumbnailUrl = URL.createObjectURL(result.thumbnailBlob);

        updatePhotos((prev) => {
          if (!prev.some((p) => p.id === taskId)) {
            URL.revokeObjectURL(processedUrl);
            URL.revokeObjectURL(thumbnailUrl);
            return prev;
          }
          return prev.map((p) => {
            if (p.id !== taskId) return p;
            revokePhotoUrls(p);
            return {
              ...p,
              status: "ready",
              fingerprint: result.fingerprint,
              originalSize: result.originalSize,
              originalWidth: result.originalWidth,
              originalHeight: result.originalHeight,
              processedBlob: result.processedBlob,
              processedUrl,
              processedSize: result.processedSize,
              processedWidth: result.processedWidth,
              processedHeight: result.processedHeight,
              processedMimeType: result.processedMimeType,
              thumbnailBlob: result.thumbnailBlob,
              thumbnailUrl,
              thumbnailSize: result.thumbnailSize,
              thumbnailWidth: result.thumbnailWidth,
              thumbnailHeight: result.thumbnailHeight,
              hasTransparency: result.hasTransparency,
              compressionPercent: result.compressionPercent,
              errorMessage: undefined,
              retryFile: undefined, // Release full-resolution original immediately.
            };
          });
        });
      } catch (err) {
        if (!mountedRef.current) return;
        const message = classifyPhotoError(err, formatHint);
        updatePhotos((prev) =>
          prev.map((p) =>
            p.id === taskId
              ? {
                  ...p,
                  status: "error",
                  errorMessage: message,
                  retryFile: file,
                }
              : p,
          ),
        );
        setNotice({ tone: "error", message });
      }
    },
    [updatePhotos],
  );

  const drainQueue = useCallback(async () => {
    if (workerActiveRef.current) return;
    workerActiveRef.current = true;

    try {
      while (queueRef.current.length > 0 && mountedRef.current) {
        const next = queueRef.current.shift()!;
        await processSingleQueuedItem(next.id, next.file);
        batchRef.current.completed += 1;
        if (mountedRef.current && queueRef.current.length > 0) {
          setBatchProgress({
            completed: batchRef.current.completed,
            total: batchRef.current.total,
          });
        }
      }
    } finally {
      workerActiveRef.current = false;
      batchRef.current = { completed: 0, total: 0 };
      if (mountedRef.current) {
        setBatchProgress(null);
      }
    }
  }, [processSingleQueuedItem]);

  const addFiles = useCallback(
    (incoming: FileList | readonly File[], sourceType: PhotoSourceType) => {
      const files = Array.from(incoming);
      if (files.length === 0) return;

      setNotice(null);
      const newRecords: ProductPhotoRecord[] = [];
      const tasks: Array<{ id: string; file: File }> = [];

      for (const file of files) {
        const id = createPhotoId();
        const order = orderCounterRef.current++;
        newRecords.push({
          id,
          order,
          isMain: false,
          status: "processing",
          sourceType,
          originalName: file.name || "Photo",
          originalSize: file.size || 0,
          originalWidth: 0,
          originalHeight: 0,
          fingerprint: null,
          processedBlob: null,
          processedUrl: null,
          processedSize: 0,
          processedWidth: 0,
          processedHeight: 0,
          processedMimeType: "",
          thumbnailBlob: null,
          thumbnailUrl: null,
          thumbnailSize: 0,
          thumbnailWidth: 0,
          thumbnailHeight: 0,
          rotation: 0,
          hasTransparency: false,
          compressionPercent: 0,
        });
        tasks.push({ id, file });
      }

      updatePhotos((prev) => [...prev, ...newRecords]);
      queueRef.current.push(...tasks);
      batchRef.current.total += tasks.length;
      setBatchProgress({
        completed: batchRef.current.completed,
        total: batchRef.current.total,
      });
      void drainQueue();
    },
    [drainQueue, updatePhotos],
  );

  const retryPhoto = useCallback(
    (photoId: string) => {
      const target = photosRef.current.find((p) => p.id === photoId);
      if (!target || !target.retryFile) return;

      const file = target.retryFile;
      setNotice(null);
      updatePhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? { ...p, status: "processing", errorMessage: undefined }
            : p,
        ),
      );
      queueRef.current.push({ id: photoId, file });
      batchRef.current.total += 1;
      setBatchProgress({
        completed: batchRef.current.completed,
        total: batchRef.current.total,
      });
      void drainQueue();
    },
    [drainQueue, updatePhotos],
  );

  const replacePhoto = useCallback(
    async (
      photoId: string,
      file: File,
      sourceType: PhotoSourceType,
    ): Promise<boolean> => {
      const existing = photosRef.current.find((p) => p.id === photoId);
      if (!existing) return false;

      setNotice(null);
      const formatHint = classifyImageFormat(file);

      // Show a non-destructive processing flag while keeping original image intact.
      try {
        const fingerprint = await computeFileFingerprint(file);
        if (isDuplicateFingerprint(fingerprint, photosRef.current, photoId)) {
          setNotice({
            tone: "warning",
            message: PHOTO_ERROR_MESSAGES.duplicate,
          });
          return false;
        }

        const result = await processProductPhotoFile(file);
        if (!mountedRef.current) return false;

        const currentTarget = photosRef.current.find((p) => p.id === photoId);
        if (!currentTarget) return false;

        const processedUrl = URL.createObjectURL(result.processedBlob);
        const thumbnailUrl = URL.createObjectURL(result.thumbnailBlob);

        updatePhotos((prev) =>
          prev.map((p) => {
            if (p.id !== photoId) return p;
            revokePhotoUrls(p);
            return {
              ...p,
              status: "ready",
              sourceType,
              originalName: file.name || p.originalName,
              fingerprint: result.fingerprint,
              originalSize: result.originalSize,
              originalWidth: result.originalWidth,
              originalHeight: result.originalHeight,
              processedBlob: result.processedBlob,
              processedUrl,
              processedSize: result.processedSize,
              processedWidth: result.processedWidth,
              processedHeight: result.processedHeight,
              processedMimeType: result.processedMimeType,
              thumbnailBlob: result.thumbnailBlob,
              thumbnailUrl,
              thumbnailSize: result.thumbnailSize,
              thumbnailWidth: result.thumbnailWidth,
              thumbnailHeight: result.thumbnailHeight,
              rotation: 0,
              hasTransparency: result.hasTransparency,
              compressionPercent: result.compressionPercent,
              errorMessage: undefined,
              retryFile: undefined,
            };
          }),
        );
        return true;
      } catch (err) {
        if (!mountedRef.current) return false;
        // Original photo remains untouched when replacement fails!
        setNotice({
          tone: "error",
          message: classifyPhotoError(err, formatHint),
        });
        return false;
      }
    },
    [updatePhotos],
  );

  const removePhoto = useCallback(
    (photoId: string) => {
      // Drop any pending queued task for the removed item.
      queueRef.current = queueRef.current.filter((item) => item.id !== photoId);
      setNotice(null);
      updatePhotos((prev) => {
        const target = prev.find((p) => p.id === photoId);
        if (target) {
          revokePhotoUrls(target);
        }
        return prev.filter((p) => p.id !== photoId);
      });
    },
    [updatePhotos],
  );

  const setMainPhoto = useCallback(
    (photoId: string) => {
      updatePhotos((prev) => {
        const target = prev.find(
          (p) => p.id === photoId && p.status === "ready",
        );
        if (!target) return prev;
        return prev.map((p) => ({
          ...p,
          isMain: p.id === photoId,
        }));
      });
    },
    [updatePhotos],
  );

  const rotatePhoto = useCallback(
    async (photoId: string, delta: 90 | -90) => {
      const target = photosRef.current.find(
        (p) => p.id === photoId && p.status === "ready" && p.processedBlob,
      );
      if (!target || !target.processedBlob) return;

      setNotice(null);
      try {
        const rotated = await rotatePhotoBlob(target.processedBlob, delta, {
          hasTransparency: target.hasTransparency,
        });
        if (!mountedRef.current) return;

        const processedUrl = URL.createObjectURL(rotated.processedBlob);
        const thumbnailUrl = URL.createObjectURL(rotated.thumbnailBlob);

        updatePhotos((prev) => {
          if (!prev.some((p) => p.id === photoId)) {
            URL.revokeObjectURL(processedUrl);
            URL.revokeObjectURL(thumbnailUrl);
            return prev;
          }
          return prev.map((p) => {
            if (p.id !== photoId) return p;
            revokePhotoUrls(p);
            return {
              ...p,
              processedBlob: rotated.processedBlob,
              processedUrl,
              processedSize: rotated.processedSize,
              processedWidth: rotated.processedWidth,
              processedHeight: rotated.processedHeight,
              processedMimeType: rotated.processedMimeType,
              thumbnailBlob: rotated.thumbnailBlob,
              thumbnailUrl,
              thumbnailSize: rotated.thumbnailSize,
              thumbnailWidth: rotated.thumbnailWidth,
              thumbnailHeight: rotated.thumbnailHeight,
              rotation: nextRotationDegrees(p.rotation, delta),
            };
          });
        });
      } catch (err) {
        if (!mountedRef.current) return;
        setNotice({ tone: "error", message: classifyPhotoError(err) });
      }
    },
    [updatePhotos],
  );

  const cropPhoto = useCallback(
    async (photoId: string, cropRect: NormalizedCropRect) => {
      const target = photosRef.current.find(
        (p) => p.id === photoId && p.status === "ready" && p.processedBlob,
      );
      if (!target || !target.processedBlob) return;

      setNotice(null);
      try {
        const cropped = await cropPhotoBlob(target.processedBlob, cropRect, {
          hasTransparency: target.hasTransparency,
        });
        if (!mountedRef.current) return;

        const processedUrl = URL.createObjectURL(cropped.processedBlob);
        const thumbnailUrl = URL.createObjectURL(cropped.thumbnailBlob);

        updatePhotos((prev) => {
          if (!prev.some((p) => p.id === photoId)) {
            URL.revokeObjectURL(processedUrl);
            URL.revokeObjectURL(thumbnailUrl);
            return prev;
          }
          return prev.map((p) => {
            if (p.id !== photoId) return p;
            revokePhotoUrls(p);
            return {
              ...p,
              processedBlob: cropped.processedBlob,
              processedUrl,
              processedSize: cropped.processedSize,
              processedWidth: cropped.processedWidth,
              processedHeight: cropped.processedHeight,
              processedMimeType: cropped.processedMimeType,
              thumbnailBlob: cropped.thumbnailBlob,
              thumbnailUrl,
              thumbnailSize: cropped.thumbnailSize,
              thumbnailWidth: cropped.thumbnailWidth,
              thumbnailHeight: cropped.thumbnailHeight,
            };
          });
        });
      } catch (err) {
        if (!mountedRef.current) return;
        setNotice({ tone: "error", message: classifyPhotoError(err) });
      }
    },
    [updatePhotos],
  );

  const clearAllPhotos = useCallback(() => {
    queueRef.current = [];
    for (const photo of photosRef.current) {
      revokePhotoUrls(photo);
    }
    setPhotos([]);
    setBatchProgress(null);
    setNotice(null);
  }, []);

  const dismissNotice = useCallback(() => setNotice(null), []);

  const readyPhotos = useMemo(
    () =>
      photos
        .filter(
          (p) => p.status === "ready" && p.processedBlob && p.processedUrl,
        )
        .sort((a, b) => a.order - b.order),
    [photos],
  );

  const mainPhoto = useMemo(
    () => readyPhotos.find((p) => p.isMain) ?? readyPhotos[0] ?? null,
    [readyPhotos],
  );

  const hasValidPhoto = useMemo(() => hasValidReadyPhoto(photos), [photos]);
  const isProcessing = useMemo(() => isPhotoProcessingActive(photos), [photos]);

  const getReadyPersistenceItems = useCallback(
    (): ReadyPhotoPersistenceItem[] =>
      readyPhotos
        .filter((p) => p.processedBlob !== null && p.thumbnailBlob !== null)
        .map((p) => ({
          id: p.id,
          order: p.order,
          isMain: p.isMain,
          mimeType: p.processedMimeType,
          processedBlob: p.processedBlob!,
          processedSize: p.processedSize,
          processedWidth: p.processedWidth,
          processedHeight: p.processedHeight,
          thumbnailBlob: p.thumbnailBlob!,
          thumbnailSize: p.thumbnailSize,
          thumbnailWidth: p.thumbnailWidth,
          thumbnailHeight: p.thumbnailHeight,
        })),
    [readyPhotos],
  );

  return {
    photos,
    mainPhoto,
    readyPhotos,
    hasValidPhoto,
    isProcessing,
    batchProgress,
    notice,
    addFiles,
    replacePhoto,
    retryPhoto,
    removePhoto,
    setMainPhoto,
    rotatePhoto,
    cropPhoto,
    dismissNotice,
    clearAllPhotos,
    getReadyPersistenceItems,
  };
}
