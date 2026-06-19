import fetch from "node-fetch";
import * as cheerio from "cheerio";

const URL_BUSQUEDA = "https://juba.scba.gov.ar/Buscar.aspx";

export interface SumarioJuba {
  codigoJuba: string;
  materia: string;
  voces: string;
  textoSumario: string;
  referenciaNormativa: string;
  citaScba: string;
  caratula: string;
  magistrados: string;
  tribunalOrigen: string;
  urlFalloCompleto: string;
}

function extraerSumarios(html: string): SumarioJuba[] {
  const $ = cheerio.load(html);
  const resultados: SumarioJuba[] = [];

  $(".resultado").each((_, el) => {
    const $resultado = $(el);

    // Materia: primer <h2> dentro del bloque
    const materia = $resultado.find("h2").first().text().trim();

    // Todos los <p> del bloque, en el orden en que Cheerio los deja
    // (el orden real del documento, aunque la jerarquía tr/td esté rota)
    const $parrafos = $resultado.find("p");

    // El código Juba: párrafo con patrón "B" o "L" seguido de números
    let codigoJuba = "";
    $parrafos.each((_, p) => {
      const t = $(p).text().trim();
      if (!codigoJuba && /^[BL]\d{4,}$/.test(t)) codigoJuba = t;
    });

    // Ancla fija: el párrafo que contiene el span de referencia normativa.
    // Los párrafos de texto inmediatamente anteriores a esa ancla
    // (excluyendo el código y "Resultado: X de Y") son voces y texto del sumario.
    const $ancla = $resultado.find("#lblReferenciaNormativa").first().closest("p");
    const indexAncla = $ancla.length ? $parrafos.index($ancla) : -1;

    const textosAntesDeAncla: string[] = [];
    $parrafos.each((i, p) => {
      if (indexAncla !== -1 && i >= indexAncla) return;
      const t = $(p).text().trim();
      if (
        t.length > 0 &&
        t !== codigoJuba &&
        !/^Resultado:/.test(t) &&
        materia.toUpperCase() !== t.toUpperCase()
      ) {
        textosAntesDeAncla.push(t);
      }
    });

    // Las voces y el texto del sumario son los dos últimos párrafos de texto
    // antes del ancla (los más cercanos a la referencia normativa).
    const voces = textosAntesDeAncla[textosAntesDeAncla.length - 2] || "";
    const textoSumario = textosAntesDeAncla[textosAntesDeAncla.length - 1] || "";

    const referenciaNormativa =
      $resultado.find("#lblReferenciaNormativa").first().text().trim() || "";

    // Bloque con Carátula / Magistrados / Tribunal Origen / link al fallo
    let citaScba = "";
    let caratula = "";
    let magistrados = "";
    let tribunalOrigen = "";
    let urlFalloCompleto = "";

    $resultado.find("p").each((_, p) => {
      const $p = $(p);
      const texto = $p.text();
      if (texto.includes("Carátula:")) {
        // El HTML separa estos datos con <br>, no con saltos de línea reales.
        // Reconstruimos el HTML interno y partimos por <br> antes de extraer texto.
        const htmlInterno = $p.html() || "";
        const lineas = htmlInterno
          .split(/<br\s*\/?>/i)
          .map((fragmento) => cheerio.load(fragmento).text().trim())
          .filter((l) => l.length > 0);

        for (const linea of lineas) {
          if (linea.startsWith("Carátula:")) {
            caratula = linea.replace("Carátula:", "").trim();
          } else if (linea.startsWith("Magistrados Votantes:")) {
            magistrados = linea.replace("Magistrados Votantes:", "").trim();
          } else if (linea.startsWith("Tribunal Origen:")) {
            tribunalOrigen = linea.replace("Tribunal Origen:", "").trim();
          } else if (
            !citaScba &&
            !linea.startsWith("Carátula:") &&
            !linea.startsWith("Magistrados Votantes:") &&
            !linea.startsWith("Tribunal Origen:") &&
            !linea.startsWith("Publicación:") &&
            linea !== "Ver el Texto Completo del Fallo" &&
            /\d{2}\/\d{2}\/\d{4}/.test(linea)
          ) {
            // La línea de cita no siempre empieza con "SCBA" (a veces empieza
            // directamente con el código de juzgado, ej: "CC0201 LP ...").
            // La identificamos porque contiene una fecha y no es ninguna
            // de las otras etiquetas conocidas del bloque.
            citaScba = linea;
          }
        }

        const href = $p.find("a").attr("href");
        if (href) urlFalloCompleto = href;
      }
    });

    if (codigoJuba) {
      // Caso normal: la búsqueda encontró sumario armado (Texto del Sumario o voces).
      resultados.push({
        codigoJuba,
        materia,
        voces,
        textoSumario,
        referenciaNormativa,
        citaScba,
        caratula,
        magistrados,
        tribunalOrigen,
        urlFalloCompleto,
      });
    } else if (caratula && citaScba) {
      // Caso alternativo: no hay sumario armado, pero la búsqueda encontró
      // el resultado por "Texto del Fallo completo" (frases largas, poco comunes
      // en sumarios cortos). No hay código B/L en este formato, así que
      // extraemos un identificador limpio de la cita (ej: "Rl 130505").
      const matchId = citaScba.match(/(?:Rl|Rc|Ac|Au)\s*\d+/i);
      const idAlternativo = matchId
        ? matchId[0].replace(/\s+/g, " ")
        : citaScba.slice(0, 40);

      resultados.push({
        codigoJuba: idAlternativo,
        materia,
        voces: "",
        textoSumario: "Sin sumario armado — coincidencia encontrada en el texto completo del fallo.",
        referenciaNormativa,
        citaScba,
        caratula,
        magistrados,
        tribunalOrigen,
        urlFalloCompleto,
      });
    }
  });

  return resultados;
}

export async function buscarEnJuba(
  terminos: string,
  materia: string
): Promise<SumarioJuba[]> {
  const resInicial = await fetch(URL_BUSQUEDA);
  const htmlInicial = await resInicial.text();
  const cookies = resInicial.headers.get("set-cookie") || "";

  const $inicial = cheerio.load(htmlInicial);
  const viewState = $inicial("#__VIEWSTATE").attr("value") || "";
  const viewStateGenerator = $inicial("#__VIEWSTATEGENERATOR").attr("value") || "";
  const eventValidation = $inicial("#__EVENTVALIDATION").attr("value") || "";

  const body = new URLSearchParams({
    __EVENTTARGET: "",
    __EVENTARGUMENT: "",
    __VIEWSTATE: viewState,
    __VIEWSTATEGENERATOR: viewStateGenerator,
    __EVENTVALIDATION: eventValidation,
    ctl00$cphMainContent$txtExpresionBusquedaRapida: terminos,
    ctl00$cphMainContent$ddlMateria: materia,
    ctl00$cphMainContent$btnUnicaBusqueda: "Buscar",
  });

  const resBusqueda = await fetch(URL_BUSQUEDA, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookies,
    },
    body: body.toString(),
  });

  const htmlResultados = await resBusqueda.text();

  return extraerSumarios(htmlResultados);
}