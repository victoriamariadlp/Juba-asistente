import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getDataSource } from "@/lib/data-source";
import { buscarEnJuba } from "@/lib/juba";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(request: Request) {
  await getDataSource();

  const body = await request.json();
  const texto = body.texto as string;

  if (!texto || !texto.trim()) {
    return NextResponse.json({ error: "Falta el texto del escrito" }, { status: 400 });
  }

  const prompt = `Sos un asistente que ayuda a un abogado a buscar jurisprudencia en Juba (el buscador de la Suprema Corte de Justicia de la Provincia de Buenos Aires).

Te paso el texto de un escrito legal. Tu tarea tiene tres pasos, en este orden:

1. Identificá la MATERIA del escrito. Tiene que ser una de estas exactamente: "Civil y Comercial", "Conflicto de Poderes", "Contencioso administrativa", "Enjuiciamiento de Magistrados", "Inconstitucionalidad", "Laboral", "Penal", "Todos".

2. Identificá la IDEA PRINCIPAL del escrito: el planteo central, en una sola oración breve y clara. Un escrito puede mencionar varios institutos jurídicos o argumentos secundarios, pero quedate solo con el más relevante, el que constituye el núcleo del planteo. No hagas una lista de todos los temas que aparecen; elegí uno solo.

3. A partir de esa idea principal (no de todo el escrito), generá entre 2 y 4 términos de búsqueda. 
Cada término debe ser 2 o 3 PALABRAS SUELTAS separadas por un espacio (no una frase ni una oración), 
en español, lenguaje jurídico, ya que el motor de Juba interpreta el espacio entre palabras como el operador "Y": busca sumarios que contengan TODAS esas palabras. Por eso conviene elegir palabras clave bien específicas del instituto jurídico y, si es posible, del hecho concreto (ej: "responsabilidad objetiva motocicleta" en vez de "la responsabilidad objetiva en accidentes de motocicleta"). Evitá artículos, preposiciones y conectores (de, la, en, que, por) salvo que sean imprescindibles.
{"materia": "...", "ideaPrincipal": "...", "terminos": ["término 1", "término 2"]}

Texto del escrito:
"""
${texto}
"""`;

  const respuestaIA = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    messages: [{ role: "user", content: prompt }],
  });

  const contenido = respuestaIA.content[0];
  let materia = "Todos";
  let ideaPrincipal = "";
  let terminos: string[] = [];

  if (contenido.type === "text") {
    try {
      const limpio = contenido.text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(limpio);
      materia = parsed.materia || "Todos";
      ideaPrincipal = parsed.ideaPrincipal || "";
      terminos = parsed.terminos || [];
    } catch (e) {
      return NextResponse.json({ error: "No se pudo interpretar la respuesta de la IA" }, { status: 500 });
    }
  }

  const terminoBusqueda = terminos[0] || "";
  console.log("Materia detectada:", materia);
  console.log("Idea principal:", ideaPrincipal);
  console.log("Término usado:", terminoBusqueda);

  const sumarios = await buscarEnJuba(terminoBusqueda, materia);
  console.log("Cantidad de sumarios encontrados:", sumarios.length);

  return NextResponse.json({ materia, ideaPrincipal, terminos, sumarios });
}