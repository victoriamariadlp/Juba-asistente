import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface SumarioParaAnalisis {
  codigoJuba: string;
  voces: string;
  textoSumario: string;
}

export async function POST(request: Request) {
  const body = await request.json();
  const texto = body.texto as string;
  const sumarios = body.sumarios as SumarioParaAnalisis[];

  if (!texto || !sumarios || sumarios.length === 0) {
    return NextResponse.json({ error: "Faltan texto o sumarios" }, { status: 400 });
  }

  const listaSumarios = sumarios
    .map(
      (s, i) =>
        `${i + 1}. codigoJuba: "${s.codigoJuba}"\nVoces: ${s.voces}\nTexto: ${s.textoSumario}`
    )
    .join("\n\n");

  const prompt = `Sos un asistente que ayuda a un abogado a evaluar qué tan relevante es cada sumario de jurisprudencia respecto a su escrito.

Te paso el texto del escrito y una lista de sumarios encontrados en una búsqueda. Para cada sumario, asigná un porcentaje de relevancia (0 a 100) que indique cuánto se relaciona ese sumario con el planteo del escrito. Considerá tanto el tema jurídico como los hechos.

No expliques nada. Devolvé SOLO un JSON con este formato exacto, sin texto adicional ni backticks:

{"resultados": [{"codigoJuba": "...", "porcentaje": 0}]}

Texto del escrito:
"""
${texto}
"""

Sumarios a evaluar:
"""
${listaSumarios}
"""`;

  const respuestaIA = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1500,
    messages: [{ role: "user", content: prompt }],
  });

  const contenido = respuestaIA.content[0];
  let resultados: { codigoJuba: string; porcentaje: number }[] = [];

  if (contenido.type === "text") {
    try {
      const limpio = contenido.text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(limpio);
      resultados = parsed.resultados || [];
    } catch (e) {
      return NextResponse.json({ error: "No se pudo interpretar la respuesta de la IA" }, { status: 500 });
    }
  }

  return NextResponse.json({ resultados });
}