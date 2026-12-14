import { useEffect, useRef, useState } from "react";
import type Konva from "konva";
import { Stage, Layer, Group, Rect, Image as KonvaImage, Transformer } from "react-konva";
import { Button, drawBadgeShapePath } from "@bhetly/design-system";

const CANVAS_SIZE = 256;

export interface BadgeDesignStudioProps {
  shape: string;
  backgroundColor: string;
  borderColor: string | null;
  onCancel: () => void;
  onSave: (blob: Blob) => void | Promise<void>;
  isSaving: boolean;
}

function useLoadedImage(file: File | null): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!file) {
      setImage(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => setImage(img);
    img.src = objectUrl;
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  return image;
}

export function BadgeDesignStudio({
  shape,
  backgroundColor,
  borderColor,
  onCancel,
  onSave,
  isSaving,
}: BadgeDesignStudioProps) {
  const [imageFile, setImageFile] = useState<File | null>(null);
  const image = useLoadedImage(imageFile);
  const stageRef = useRef<Konva.Stage>(null);
  const imageNodeRef = useRef<Konva.Image>(null);
  const transformerRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    if (image && imageNodeRef.current && transformerRef.current) {
      transformerRef.current.nodes([imageNodeRef.current]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  }, [image]);

  function selectImageNode(): void {
    const node = imageNodeRef.current;
    if (node) transformerRef.current?.nodes([node]);
  }

  function handleSave(): void {
    const stage = stageRef.current;
    if (!stage) return;
    stage.toBlob({
      callback: (blob) => {
        if (blob) void onSave(blob);
      },
    });
  }

  const clipFunc = (ctx: Konva.Context) => {
    drawBadgeShapePath(ctx, shape, CANVAS_SIZE, CANVAS_SIZE);
  };

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">Badge Design Studio</span>
        <label className="text-sm text-primary underline">
          Upload image
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      <div
        className="self-center overflow-hidden rounded-md border border-dashed border-border"
        style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}
      >
        <Stage ref={stageRef} width={CANVAS_SIZE} height={CANVAS_SIZE}>
          <Layer>
            <Group clipFunc={clipFunc}>
              <Rect x={0} y={0} width={CANVAS_SIZE} height={CANVAS_SIZE} fill={backgroundColor} />
              {image && (
                <KonvaImage
                  ref={imageNodeRef}
                  image={image}
                  x={CANVAS_SIZE / 2 - image.width / 4}
                  y={CANVAS_SIZE / 2 - image.height / 4}
                  width={image.width / 2}
                  height={image.height / 2}
                  draggable
                  onClick={selectImageNode}
                  onTap={selectImageNode}
                />
              )}
            </Group>
            {borderColor && (
              <Group clipFunc={clipFunc} listening={false}>
                <Rect
                  x={0}
                  y={0}
                  width={CANVAS_SIZE}
                  height={CANVAS_SIZE}
                  stroke={borderColor}
                  strokeWidth={8}
                />
              </Group>
            )}
            {image && <Transformer ref={transformerRef} rotateEnabled keepRatio={false} />}
          </Layer>
        </Stage>
      </div>

      <p className="text-xs text-muted-foreground">
        Drag to position, use the handles to resize or rotate. Saving flattens this into a single
        image for the badge.
      </p>

      <div className="flex gap-2">
        <Button type="button" onClick={handleSave} isLoading={isSaving} disabled={!image}>
          Save design
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
