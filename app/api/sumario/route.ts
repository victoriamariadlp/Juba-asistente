import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { Sumario } from "@/lib/entities/Sumario";

export async function POST(request: Request) {
  const dataSource = await getDataSource();
  const repo = dataSource.getRepository(Sumario);

  const body = await request.json();
  const {
    codigoJuba,
    materia,
    voces,
    textoSumario,
    citaScba,
    caratula,
    magistrados,
    tribunalOrigen,
    estado,
  } = body;

  if (!codigoJuba || !estado) {
    return NextResponse.json(
      { error: "Faltan codigoJuba o estado" },
      { status: 400 }
    );
  }

  let registro = await repo.findOne({ where: { codigoJuba } });

  if (registro) {
    registro.estado = estado;
  } else {
    registro = repo.create({
      codigoJuba,
      materia,
      voces,
      textoSumario,
      citaScba,
      caratula,
      magistrados,
      tribunalOrigen,
      estado,
    });
  }

  await repo.save(registro);

  return NextResponse.json({ ok: true, sumario: registro });
}

export async function GET() {
  const dataSource = await getDataSource();
  const repo = dataSource.getRepository(Sumario);

  const guardados = await repo.find({ where: { estado: "guardado" } });

  return NextResponse.json({ guardados });
}