import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface SumarioGuardado {
  codigoJuba: string;
  voces: string;
  textoSumario: string;
  caratula: string;
  citaScba: string;
}

export async function POST(request: Request) {
  const body = await request.json();
  const texto = body.texto as string;
  const guardados = body.guardados as SumarioGuardado[];

  if (!texto || !guardados || guardados.length === 0) {
    return NextResponse.json({ error: "Faltan texto o sumarios guardados" }, { status: 400 });
  }

  const listaGuardados = guardados
    .map(
      (s, i) =>
        `${i + 1}. codigoJuba: "${s.codigoJuba}"\nCarátula: ${s.caratula}\nCita: ${s.citaScba}\nVoces: ${s.voces}\nTexto del sumario: ${s.textoSumario}`
    )
    .join("\n\n");

  const prompt = `Sos un asistente que ayuda a un abogado a mejorar un escrito incorporando jurisprudencia relevante que ya seleccionó.

Te paso el texto del escrito y una lista de sumarios de jurisprudencia que el abogado ya marcó como relevantes. Para cada sumario que realmente aporte algo concreto al escrito (no fuerces todos si alguno no aporta), generá una sugerencia de incorporación.

Cada sugerencia debe tener:
- "sumarioRef": el codigoJuba exacto del sumario referido (copiado tal cual de la lista, no lo inventes).
- "textoSugerido": una oración breve, en lenguaje jurídico formal, lista para insertar en el escrito, que conecte el argumento con el fallo. NO incluyas la cita del fallo en este texto; la cita se agrega después de forma automática.
- "explicacion": una explicación breve (1-2 oraciones) de por qué este agregado fortalece el escrito.

No expliques nada más, no listes sumarios que no aporten nada al escrito. Devolvé SOLO un JSON con este formato exacto, sin texto adicional ni backticks:

{"sugerencias": [{"sumarioRef": "...", "textoSugerido": "...", "explicacion": "..."}]}

Texto del escrito:
"""
${texto}
"""

Sumarios guardados:
"""
${listaGuardados}
"""`;

  const respuestaIA = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2000,
    messages: [{ role: "user", content: prompt }],
  });

  const contenido = respuestaIA.content[0];
  let sugerenciasIA: {
    sumarioRef: string;
    textoSugerido: string;
    explicacion: string;
  }[] = [];

  if (contenido.type === "text") {
    try {
      const limpio = contenido.text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(limpio);
      sugerenciasIA = parsed.sugerencias || [];
    } catch (e) {
      return NextResponse.json({ error: "No se pudo interpretar la respuesta de la IA" }, { status: 500 });
    }
  }

  // La cita textual NUNCA la genera la IA: se arma acá en código, con los
  // datos reales guardados del sumario (citaScba + carátula tal como vienen
  // de Juba), para garantizar que llegue exacta, sin que el modelo la toque.
  const sugerencias = sugerenciasIA
    .map((sug, i) => {
      const sumario = guardados.find((g) => g.codigoJuba === sug.sumarioRef);
      if (!sumario) {
        console.log("Sugerencia descartada: sumarioRef no encontrado:", sug.sumarioRef);
        return null;
      }

      const citaTextual = `${sumario.citaScba.trim()}, ${sumario.caratula.trim()}`;

      return {
        id: `cita_${i}_${sug.sumarioRef}`,
        sumarioRef: sug.sumarioRef,
        citaTextual,
        textoSugerido: sug.textoSugerido,
        explicacion: sug.explicacion,
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  console.log("IDs de sugerencias generadas:", sugerencias.map((s) => s.id));

  return NextResponse.json({ sugerencias });
}