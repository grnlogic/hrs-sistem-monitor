import type React from "react";
import ReactCrop, { Crop as CropType, PixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

const ASPECT_RATIO = 1;
const MIN_DIMENSION = 150;

interface CropModalProps {
  crop: CropType | undefined;
  setCrop: (crop: CropType) => void;
  setCompletedCrop: (crop: PixelCrop) => void;
  imgSrc: string;
  imgRef: React.RefObject<HTMLImageElement>;
  onImageLoad: (e: React.SyntheticEvent<HTMLImageElement>) => void;
  handleCancelCrop: () => void;
  handleCropComplete: () => void;
  completedCrop: PixelCrop | undefined;
}

export function CropModal({
  crop,
  setCrop,
  setCompletedCrop,
  imgSrc,
  imgRef,
  onImageLoad,
  handleCancelCrop,
  handleCropComplete,
  completedCrop,
}: CropModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <section className="hrd-tile w-[min(640px,100%)]">
        <div className="hrd-tile-top">
          <h2>Crop foto profil</h2>
        </div>
        <div className="max-h-96 overflow-auto rounded-lg border border-[var(--line)] bg-[var(--sunken)] p-2">
          <ReactCrop
            crop={crop}
            onChange={(_, percentCrop) => setCrop(percentCrop)}
            onComplete={(c) => setCompletedCrop(c)}
            aspect={ASPECT_RATIO}
            minWidth={MIN_DIMENSION}
            minHeight={MIN_DIMENSION}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              alt="Crop foto"
              src={imgSrc}
              onLoad={onImageLoad}
              className="max-w-full h-auto"
            />
          </ReactCrop>
        </div>
        <p className="hrd-hint mt-2 mb-0">
          Seret untuk mengatur area crop. Foto akan dipotong menjadi bentuk persegi.
        </p>
        <div className="hrd-form-foot">
          <button
            type="button"
            className="hrd-btn"
            onClick={handleCancelCrop}
          >
            Batal
          </button>
          <button
            type="button"
            className="hrd-btn primary"
            onClick={handleCropComplete}
            disabled={!completedCrop}
          >
            Selesai &amp; upload
          </button>
        </div>
      </section>
    </div>
  );
}
