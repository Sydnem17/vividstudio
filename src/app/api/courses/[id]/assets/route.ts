import { NextResponse } from "next/server";
import { AssetError, MAX_ASSET_BYTES, listAssets, saveAsset } from "@/server/assets";
import { getCourse } from "@/server/store";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  if (!(await getCourse(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(await listAssets(id));
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  if (!(await getCourse(id))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File)) {
    return NextResponse.json({ error: "No file was uploaded." }, { status: 400 });
  }
  if (file.size > MAX_ASSET_BYTES) {
    return NextResponse.json({ error: "That image is too large." }, { status: 413 });
  }

  try {
    const record = await saveAsset(id, {
      filename: file.name,
      mime: file.type,
      data: Buffer.from(await file.arrayBuffer()),
      // Measured in the browser before upload; the server does not decode the
      // image, so a malformed value costs layout accuracy and nothing else.
      width: Number(form.get("width") ?? 0),
      height: Number(form.get("height") ?? 0),
    });
    return NextResponse.json(record, { status: 201 });
  } catch (error) {
    if (error instanceof AssetError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
