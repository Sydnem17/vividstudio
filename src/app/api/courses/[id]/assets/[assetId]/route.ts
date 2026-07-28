import { NextResponse } from "next/server";
import { deleteAsset, readAsset } from "@/server/assets";

type Params = { params: Promise<{ id: string; assetId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id, assetId } = await params;
  const asset = await readAsset(id, assetId);
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return new NextResponse(asset.data as unknown as BodyInit, {
    headers: {
      "content-type": asset.record.mime,
      "content-length": String(asset.record.bytes),
      // Asset ids are immutable, so the file at this URL never changes.
      "cache-control": "public, max-age=31536000, immutable",
      // Belt and braces: never let an uploaded file be interpreted as markup.
      "content-disposition": `inline; filename="${asset.record.filename}"`,
      "x-content-type-options": "nosniff",
    },
  });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id, assetId } = await params;
  await deleteAsset(id, assetId);
  return new NextResponse(null, { status: 204 });
}
