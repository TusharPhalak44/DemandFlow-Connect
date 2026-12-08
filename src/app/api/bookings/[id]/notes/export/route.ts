import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { AuthError } from "@/features/auth/server/permissions";
import {
  buildMomExportDocumentForActor,
  NotesServiceError,
} from "@/features/ai-mom/server/notes-service";
import {
  exportMomToDocx,
  exportMomToPdf,
} from "@/features/ai-mom/server/exporters";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const { id } = await context.params;
    const format = (
      request.nextUrl.searchParams.get("format") || "pdf"
    ).toLowerCase();

    const doc = await buildMomExportDocumentForActor(session, id);
    const shortId = id.slice(0, 8);

    if (format === "docx") {
      const buffer = await exportMomToDocx(doc);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="demandflow-mom-${shortId}.docx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const buffer = await exportMomToPdf(doc);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="demandflow-mom-${shortId}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError || err instanceof NotesServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to export MoM" },
      { status: 500 },
    );
  }
}
