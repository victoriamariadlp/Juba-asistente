import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { EscritoGuardado } from "@/lib/entities/Escritoguardado";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const idNumero = Number(id);

  if (Number.isNaN(idNumero)) {
    return NextResponse.json({ error: "Id inválido" }, { status: 400 });
  }

  const dataSource = await getDataSource();
  const repo = dataSource.getRepository(EscritoGuardado);

  const escrito = await repo.findOne({ where: { id: idNumero } });

  if (!escrito) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  return NextResponse.json({ escrito });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const idNumero = Number(id);

  if (Number.isNaN(idNumero)) {
    return NextResponse.json({ error: "Id inválido" }, { status: 400 });
  }

  const dataSource = await getDataSource();
  const repo = dataSource.getRepository(EscritoGuardado);

  await repo.delete({ id: idNumero });

  return NextResponse.json({ ok: true });
}