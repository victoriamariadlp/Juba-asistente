import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface SugerenciaAceptada {
  id: string;
  citaTextual: string;
  textoSugerido: string;
}

export async function POST(request: Request) {
  const body = await request.json();
  const texto = body.texto as string;
  const sugerencias = body.sugerencias as SugerenciaAceptada[];

  if (!texto || !sugerencias || sugerencias.length === 0) {
    return NextResponse.json({ error: "Faltan texto o sugerencias" }, { status: 400 });
  }

  // A la IA le mandamos un marcador por cada sugerencia, NUNCA la cita real.
  // Así, la IA decide dónde insertar cada agregado, pero el contenido de la
  // cita nunca pasa por su generación de texto: se reemplaza después, en
  // código, garantizando que llegue idéntica a como está guardada.
  const listaSugerencias = sugerencias
    .map(
      (s, i) =>
        `${i + 1}. Marcador: ${s.id}\nTexto a incorporar antes del marcador: ${s.textoSugerido}\n(Después del texto, insertá el marcador "${s.id}" entre paréntesis, así: (${s.id}). No reemplaces el marcador por ningún otro texto.)`
    )
    .join("\n\n");

  const prompt = `Sos un asistente que ayuda a un abogado a incorporar referencias a jurisprudencia en un escrito ya redactado.

Te paso el texto original de un escrito y una lista de sugerencias de incorporación, ya aprobadas por el abogado. Tu tarea es reescribir el escrito completo incorporando cada sugerencia en el lugar donde mejor corresponda según el contexto, integrándola de forma natural en los párrafos existentes.

IMPORTANTE: cada sugerencia tiene un marcador (algo como "cita_0_B5088302"). Cuando incorpores una sugerencia, escribí el texto sugerido y luego el marcador EXACTO entre paréntesis, tal cual te lo paso, sin modificarlo, sin traducirlo, sin agregar ni quitar caracteres. Más adelante ese marcador será reemplazado automáticamente por la cita real; vos NUNCA debés escribir el contenido de la cita, solo el marcador entre paréntesis.

No agregues sugerencias que no estén en la lista. No cambies el resto del contenido del escrito más de lo necesario para integrar los agregados: el resto del texto debe quedar igual.

Devolvé SOLO el texto completo del escrito ya editado, sin explicaciones, sin comentarios, sin backticks ni markdown.

Texto original:
"""
${texto}
"""

Sugerencias aprobadas:
"""
${listaSugerencias}
"""`;

  const respuestaIA = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    messages: [{ role: "user", content: prompt }],
  });

  const contenido = respuestaIA.content[0];
  let textoConMarcadores = contenido.type === "text" ? contenido.text.trim() : "";

  console.log("stop_reason de la IA:", respuestaIA.stop_reason);
  console.log("Longitud texto original:", texto.length);
  console.log("Longitud texto devuelto por la IA:", textoConMarcadores.length);
  console.log("TEXTO DEVUELTO POR LA IA (completo):", textoConMarcadores);

  // Verificación: confirmamos que la IA efectivamente insertó cada marcador
  // antes de reemplazarlo. Si algún marcador no aparece, esa sugerencia no
  // se incorporó (la IA la omitió o lo escribió distinto a lo pedido), y lo
  // reportamos en vez de devolver el texto como si todo hubiera salido bien.
  const noEncontrados: string[] = [];

  for (const sug of sugerencias) {
    const marcador = `(${sug.id})`;
    if (!textoConMarcadores.includes(marcador)) {
      noEncontrados.push(sug.id);
      continue;
    }
    textoConMarcadores = textoConMarcadores.split(marcador).join(`(${sug.citaTextual})`);
  }

  return NextResponse.json({
    textoEditado: textoConMarcadores,
    sugerenciasNoIncorporadas: noEncontrados,
  });
}