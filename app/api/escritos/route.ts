import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { EscritoGuardado } from "@/lib/entities/Escritoguardado";

export async function POST(request: Request) {
  try {
    const dataSource = await getDataSource();
    const repo = dataSource.getRepository(EscritoGuardado);

    const body = await request.json();
    const { titulo, texto } = body;

    if (!titulo || !texto) {
      return NextResponse.json(
        { error: "Faltan título o texto" },
        { status: 400 }
      );
    }

    const registro = repo.create({
      titulo,
      texto,
    });

    await repo.save(registro);

    return NextResponse.json({
      ok: true,
      escrito: registro,
    });
  } catch (error) {
    console.error("ERROR ESCRITOS:", error);

    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Error desconocido",
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const dataSource = await getDataSource();
    const repo = dataSource.getRepository(EscritoGuardado);

    const escritos = await repo.find({
      order: {
        actualizadoEn: "DESC",
      },
    });

    return NextResponse.json({
      escritos,
    });
  } catch (error) {
    console.error("ERROR LISTANDO ESCRITOS:", error);

    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Error desconocido",
      },
      { status: 500 }
    );
  }
}