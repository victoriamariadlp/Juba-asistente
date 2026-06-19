import { Document, Packer, Paragraph, TextRun } from "docx";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const texto = body.texto as string;
    const titulo = (body.titulo as string) || "Escrito";

    if (!texto) {
      return Response.json(
        { error: "Falta el texto" },
        { status: 400 }
      );
    }

    const parrafos = texto
      .split("\n")
      .filter((linea) => linea.trim().length > 0)
      .map(
        (linea) =>
          new Paragraph({
            children: [new TextRun(linea.trim())],
            spacing: {
              after: 200,
            },
          })
      );

    const doc = new Document({
      styles: {
        default: {
          document: {
            run: {
              font: "Arial",
              size: 24,
            },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              size: {
                width: 12240,
                height: 15840,
              },
              margin: {
                top: 1440,
                right: 1440,
                bottom: 1440,
                left: 1440,
              },
            },
          },
          children: parrafos,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);

    const nombreArchivo =
      `${titulo.replace(/[^a-zA-Z0-9 ]/g, "").trim() || "escrito"}.docx`;

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition":
          `attachment; filename="${nombreArchivo}"`,
      },
    });
  } catch (error) {
    console.error(error);

    return Response.json(
      { error: "Error al generar el documento" },
      { status: 500 }
    );
  }
}