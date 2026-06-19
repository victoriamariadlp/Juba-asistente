"use client";

import { useState, useEffect, useRef } from "react";

interface Sumario {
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

interface Sugerencia {
  id: string;
  sumarioRef: string;
  citaTextual: string;
  textoSugerido: string;
  explicacion: string; // Explicación jurídica desde la API
}

interface EscritoGuardado {
  id: number;
  titulo: string;
  texto: string;
  actualizadoEn: string;
}

type EstadoSugerencia = "pendiente" | "agregar" | "descartar";
type Estado = "pendiente" | "guardado" | "descartado";
type Pestana = "buscador" | "escritos";

const COLOR = {
  fondo: "#FAF9F6",
  superficie: "#FFFFFF",
  borde: "#DDD8CC",
  bordeSuave: "#EBE7DC",
  texto: "#22201B",
  textoSecundario: "#6B6759",
  textoTerciario: "#9A9684",
  acentoVerde: "#1D7A4C",
  acentoVerdeFondo: "#E8F3EC",
  acentoVerdeBorde: "#9CCBAE",
  acentoRojo: "#B23A2E",
  acentoRojoFondo: "#F8ECE9",
  acentoRojoBorde: "#E0AEA5",
  acentoOscuro: "#22201B",
};

function calcularDiffVSCode(original: string, editado: string) {
  const palabrasA = original.split(/(\s+)/);
  const palabrasB = editado.split(/(\s+)/);

  const n = palabrasA.length;
  const m = palabrasB.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (palabrasA[i] === palabrasB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const resultado: { texto: string; tipo: "igual" | "eliminado" | "agregado" }[] = [];
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (palabrasA[i] === palabrasB[j]) {
      resultado.push({ texto: palabrasA[i], tipo: "igual" });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      resultado.push({ texto: palabrasA[i], tipo: "eliminado" });
      i++;
    } else {
      resultado.push({ texto: palabrasB[j], tipo: "agregado" });
      j++;
    }
  }

  while (i < n) {
    resultado.push({ texto: palabrasA[i], tipo: "eliminado" });
    i++;
  }
  while (j < m) {
    resultado.push({ texto: palabrasB[j], tipo: "agregado" });
    j++;
  }

  return resultado;
}

export default function Home() {
  const [pestanaActual, setPestanaActual] = useState<Pestana>("buscador");
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [sumarios, setSumarios] = useState<Sumario[]>([]);
  const [estados, setEstados] = useState<Record<string, Estado>>({});
  const [indiceActual, setIndiceActual] = useState(0);
  const [materiaDetectada, setMateriaDetectada] = useState("");
  const [ideaPrincipal, setIdeaPrincipal] = useState("");
  const [terminosGenerados, setTerminosGenerados] = useState<string[]>([]);
  const [terminoUsado, setTerminoUsado] = useState("");
  const [relevancias, setRelevancias] = useState<Record<string, number>>({});
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [estadosSugerencias, setEstadosSugerencias] = useState<Record<string, EstadoSugerencia>>({});
  const [cargandoSugerencias, setCargandoSugerencias] = useState(false);
  const [textoEditado, setTextoEditado] = useState("");
  const [cargandoEdicion, setCargandoEdicion] = useState(false);
  const [noIncorporadas, setNoIncorporadas] = useState<string[]>([]);
  const [misEscritos, setMisEscritos] = useState<EscritoGuardado[]>([]);
  const [mostrarGuardar, setMostrarGuardar] = useState(false);
  const [tituloGuardar, setTituloGuardar] = useState("");
  const [guardandoEscrito, setGuardandoEscrito] = useState(false);
  const [exportandoDocx, setExportandoDocx] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [escritoAbierto, setEscritoAbierto] = useState<EscritoGuardado | null>(null);
  const refCarrusel = useRef<HTMLDivElement | null>(null);
  const refSugerencias = useRef<HTMLDivElement | null>(null);
  const refComparacion = useRef<HTMLDivElement | null>(null);

  // Lleva la vista hasta el carrusel apenas llegan resultados nuevos,
  // para que no quede arriba sin que se note que ya hay algo nuevo.
  useEffect(() => {
    if (sumarios.length > 0 && refCarrusel.current) {
      refCarrusel.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [sumarios]);

  // Lleva la vista hasta las sugerencias apenas se generan.
  useEffect(() => {
    if (sugerencias.length > 0 && refSugerencias.current) {
      refSugerencias.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [sugerencias]);

  // Lleva la vista hasta la comparación apenas se aplica la edición.
  useEffect(() => {
    if (textoEditado && refComparacion.current) {
      refComparacion.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [textoEditado]);

  // FUNCIÓN PARA REINICIAR TODO EL TRABAJO ACTUAL Y EMPEZAR OTRO ESCRITO
  function reiniciarBuscador() {
    setTexto("");
    setTextoEditado("");
    setSumarios([]);
    setEstados({});
    setIndiceActual(0);
    setMateriaDetectada("");
    setIdeaPrincipal("");
    setTerminosGenerados([]);
    setTerminoUsado("");
    setRelevancias({});
    setSugerencias([]);
    setEstadosSugerencias({});
    setNoIncorporadas([]);
    setEscritoAbierto(null);
  }

  async function buscar() {
    setCargando(true);
    const res = await fetch("/api/buscar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texto }),
    });
    const data = await res.json();

    const nuevosSumarios: Sumario[] = data.sumarios || [];
    const nuevosEstados: Record<string, Estado> = {};
    nuevosSumarios.forEach((s) => {
      nuevosEstados[s.codigoJuba] = "pendiente";
    });

    setSumarios(nuevosSumarios);
    setEstados(nuevosEstados);
    setIndiceActual(0);
    setMateriaDetectada(data.materia || "");
    setIdeaPrincipal(data.ideaPrincipal || "");
    setTerminosGenerados(data.terminos || []);
    setTerminoUsado((data.terminos && data.terminos[0]) || "");
    setRelevancias({});
    setSugerencias([]);
    setEstadosSugerencias({});
    setTextoEditado("");
    setCargando(false);

    if (nuevosSumarios.length > 0) {
      fetch("/api/relevancia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto,
          sumarios: nuevosSumarios.map((s) => ({
            codigoJuba: s.codigoJuba,
            voces: s.voces,
            textoSumario: s.textoSumario,
          })),
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          const nuevasRelevancias: Record<string, number> = {};
          (data.resultados || []).forEach(
            (r: { codigoJuba: string; porcentaje: number }) => {
              nuevasRelevancias[r.codigoJuba] = r.porcentaje;
            }
          );
          setRelevancias(nuevasRelevancias);
        })
        .catch(() => {});
    }
  }

  async function guardarEstado(sumario: Sumario, estado: "guardado" | "descartado") {
    setEstados((prev) => ({ ...prev, [sumario.codigoJuba]: estado }));

    await fetch("/api/sumario", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...sumario, estado }),
    });
  }

  async function decidirEnCarrusel(estado: "guardado" | "descartado") {
    const actual = sumarios[indiceActual];
    if (!actual) return;

    await guardarEstado(actual, estado);

    if (indiceActual < sumarios.length - 1) {
      setIndiceActual(indiceActual + 1);
    }
  }

  function reiniciarCarrusel() {
    setIndiceActual(0);
  }

  const actual = sumarios[indiceActual];
  const esUltimo = indiceActual === sumarios.length - 1;
  
  const guardados = sumarios
    .filter((s) => estados[s.codigoJuba] === "guardado")
    .slice()
    .sort((a, b) => (relevancias[b.codigoJuba] ?? -1) - (relevancias[a.codigoJuba] ?? -1));

  const refSugerenciasEnCurso = useRef(false);

  async function generarSugerencias() {
    if (guardados.length === 0) return;
    if (refSugerenciasEnCurso.current) return;
    refSugerenciasEnCurso.current = true;

    setCargandoSugerencias(true);
    try {
      const res = await fetch("/api/sugerencias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto,
          guardados: guardados.map((s) => ({
            codigoJuba: s.codigoJuba,
            voces: s.voces,
            textoSumario: s.textoSumario,
            caratula: s.caratula,
            citaScba: s.citaScba,
          })),
        }),
      });
      const data = await res.json();
      const nuevasSugerencias: Sugerencia[] = data.sugerencias || [];
      setSugerencias(nuevasSugerencias);
      
      const nuevosEstadosSug: Record<string, EstadoSugerencia> = {};
      nuevasSugerencias.forEach((s) => {
        nuevosEstadosSug[s.id] = "pendiente";
      });
      setEstadosSugerencias(nuevosEstadosSug);
      setTextoEditado("");
    } catch (e) {
      console.error(e);
    } finally {
      setCargandoSugerencias(false);
      refSugerenciasEnCurso.current = false;
    }
  }

  function decidirSugerencia(id: string, decision: "agregar" | "descartar") {
    setEstadosSugerencias((prev) => ({ ...prev, [id]: decision }));
  }

  async function aplicarSugerencias() {
    const aceptadas = sugerencias.filter(
      (s) => estadosSugerencias[s.id] === "agregar"
    );
    if (aceptadas.length === 0) return;

    setCargandoEdicion(true);
    const res = await fetch("/api/aplicar-sugerencias", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        texto,
        sugerencias: aceptadas.map((s) => ({
          id: s.id,
          citaTextual: s.citaTextual,
          textoSugerido: s.textoSugerido,
        })),
      }),
    });
    const data = await res.json();
    setTextoEditado(data.textoEditado || "");
    setNoIncorporadas(data.sugerenciasNoIncorporadas || []);
    setCargandoEdicion(false);
  }

  useEffect(() => {
    fetch("/api/escritos")
      .then((r) => r.json())
      .then((data) => setMisEscritos(data.escritos || []))
      .catch(() => {});
  }, []);

  function textoParaGuardar() {
    return textoEditado || texto;
  }

  async function confirmarGuardarEscrito() {
    if (!tituloGuardar.trim()) return;

    setGuardandoEscrito(true);
    const res = await fetch("/api/escritos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titulo: tituloGuardar.trim(),
        texto: textoParaGuardar(),
      }),
    });
    const data = await res.json();

    if (data.escrito) {
      setMisEscritos((prev) => [data.escrito, ...prev]);
    }

    setGuardandoEscrito(false);
    setMostrarGuardar(false);
    setTituloGuardar("");
  }

  function abrirEscritoGuardado(escrito: EscritoGuardado) {
    setEscritoAbierto(escrito);
    setTexto(escrito.texto);
    setTextoEditado("");
    setSumarios([]);
    setSugerencias([]);
    setMateriaDetectada("");
    setPestanaActual("buscador");
  }

  async function eliminarEscritoGuardado(id: number) {
    await fetch(`/api/escritos/${id}`, { method: "DELETE" });
    setMisEscritos((prev) => prev.filter((e) => e.id !== id));
    if (escritoAbierto?.id === id) {
      cerrarEscritoAbierto();
    }
  }

  function cerrarEscritoAbierto() {
    setEscritoAbierto(null);
    setTexto("");
    setTextoEditado("");
    setSumarios([]);
    setSugerencias([]);
    setMateriaDetectada("");
  }

  async function exportarDocx() {
    setExportandoDocx(true);
    const res = await fetch("/api/exportar-docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        texto: textoParaGuardar(),
        titulo: escritoAbierto?.titulo || tituloGuardar || "Escrito",
      }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${escritoAbierto?.titulo || "escrito"}.docx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportandoDocx(false);
  }

  async function copiarAlPortapapeles() {
    await navigator.clipboard.writeText(textoParaGuardar());
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  function imprimirEscrito() {
    const ventana = window.open("", "_blank");
    if (!ventana) return;
    const parrafos = textoParaGuardar()
      .split("\n")
      .filter((l) => l.trim().length > 0)
      .map((l) => `<p>${l.trim()}</p>`)
      .join("\n");
    ventana.document.write(`
      <html>
        <head>
          <title>${escritoAbierto?.titulo || "Imprimir escrito"}</title>
          <style>
            body { font-family: Georgia, serif; font-size: 14px; line-height: 1.7; max-width: 700px; margin: 40px auto; }
            p { margin-bottom: 12px; }
          </style>
        </head>
        <body>${parrafos}</body>
      </html>
    `);
    ventana.document.close();
    ventana.focus();
    ventana.print();
  }

  const diffResultados = textoEditado ? calcularDiffVSCode(texto, textoEditado) : [];

  return (
    <main
      className="app-shell"
      style={{
        background: COLOR.fondo,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        color: COLOR.texto,
        minHeight: "100vh",
        padding: "2rem 1rem"
      }}
    >
      <div className="app-contenido" style={{ maxWidth: 900, margin: "0 auto" }}>
        <h1 style={{ fontSize: 24, fontWeight: 600, marginBottom: 4, letterSpacing: "-0.01em" }}>
          Buscador de jurisprudencia
        </h1>
        <p style={{ fontSize: 14, color: COLOR.textoSecundario, marginBottom: "1.5rem" }}>
          Herramienta de análisis legal con conexión a Juba.
        </p>

        {/* Sistema de Pestañas Nav */}
        <div style={{ display: "flex", borderBottom: `1px solid ${COLOR.borde}`, marginBottom: "1.5rem", gap: 8 }}>
          <button
            onClick={() => setPestanaActual("buscador")}
            style={{
              padding: "0.5rem 1rem",
              fontSize: 14,
              fontWeight: 600,
              background: "none",
              border: "none",
              borderBottom: pestanaActual === "buscador" ? `2px solid ${COLOR.acentoOscuro}` : "2px solid transparent",
              color: pestanaActual === "buscador" ? COLOR.texto : COLOR.textoTerciario,
              cursor: "pointer",
              marginBottom: -1
            }}
          >
            🔍 Buscador {escritoAbierto && `(Editando: ${escritoAbierto.titulo})`}
          </button>
          <button
            onClick={() => setPestanaActual("escritos")}
            style={{
              padding: "0.5rem 1rem",
              fontSize: 14,
              fontWeight: 600,
              background: "none",
              border: "none",
              borderBottom: pestanaActual === "escritos" ? `2px solid ${COLOR.acentoOscuro}` : "2px solid transparent",
              color: pestanaActual === "escritos" ? COLOR.texto : COLOR.textoTerciario,
              cursor: "pointer",
              marginBottom: -1
            }}
          >
            📁 Mis Escritos ({misEscritos.length})
          </button>
        </div>

        {/* PESTAÑA: BUSCADOR */}
        <div style={{ display: pestanaActual === "buscador" ? "block" : "none" }}>
          {escritoAbierto && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: COLOR.acentoVerdeFondo, border: `1px solid ${COLOR.acentoVerdeBorde}`, borderRadius: 8, padding: "8px 12px", marginBottom: "1rem" }}>
              <span style={{ fontSize: 13, color: COLOR.acentoVerde, fontWeight: 600 }}>
                📂 Viendo escrito guardado: <strong>{escritoAbierto.titulo}</strong>
              </span>
              <button
                onClick={cerrarEscritoAbierto}
                style={{ background: "none", border: "none", color: COLOR.textoSecundario, cursor: "pointer", fontSize: 12, fontWeight: 600 }}
              >
                Cerrar escrito ✕
              </button>
            </div>
          )}

          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Pegá acá el texto del caso..."
            rows={8}
            style={{
              width: "100%",
              padding: "0.75rem 1rem",
              fontSize: 14,
              fontFamily: "inherit",
              border: `1px solid ${COLOR.borde}`,
              borderRadius: 10,
              background: COLOR.superficie,
              color: COLOR.texto,
              resize: "vertical",
              marginBottom: "0.75rem",
              boxSizing: "border-box",
            }}
          />

          <div style={{ display: "flex", gap: 10, marginBottom: "0.75rem" }}>
            <button
              onClick={buscar}
              disabled={cargando || !texto}
              style={{
                padding: "0.65rem 1.4rem",
                fontSize: 14,
                fontWeight: 600,
                color: "#fff",
                background: cargando || !texto ? "#B8B3A1" : COLOR.acentoOscuro,
                border: "none",
                borderRadius: 8,
                cursor: cargando || !texto ? "default" : "pointer",
              }}
            >
              {cargando ? "Buscando..." : "Buscar jurisprudencia"}
            </button>

            {/* BOTÓN NUEVO / REINICIAR */}
            {(texto || sumarios.length > 0) && (
              <button
                onClick={reiniciarBuscador}
                style={{
                  padding: "0.65rem 1.2rem",
                  fontSize: 14,
                  fontWeight: 600,
                  color: COLOR.acentoRojo,
                  background: COLOR.acentoRojoFondo,
                  border: `1px solid ${COLOR.acentoRojoBorde}`,
                  borderRadius: 8,
                  cursor: "pointer",
                }}
              >
                🗑️ Limpiar / Nuevo escrito
              </button>
            )}
          </div>

          {materiaDetectada && (
            <div style={{ marginTop: "1.5rem", background: COLOR.superficie, border: `1px solid ${COLOR.bordeSuave}`, borderRadius: 10, padding: "1rem 1.25rem" }}>
              <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: COLOR.textoTerciario, marginBottom: 6 }}>
                Lo que detectamos
              </p>
              <p style={{ fontSize: 14, marginBottom: 8 }}>
                <strong>{materiaDetectada}</strong>
                {ideaPrincipal && <> — {ideaPrincipal}</>}
              </p>
              {terminosGenerados.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {terminosGenerados.map((termino) => {
                    const esUsado = termino === terminoUsado;
                    return (
                      <span
                        key={termino}
                        style={{
                          fontSize: 12,
                          fontWeight: esUsado ? 700 : 400,
                          padding: "4px 10px",
                          borderRadius: 999,
                          background: esUsado ? COLOR.acentoVerdeFondo : COLOR.fondo,
                          color: esUsado ? COLOR.acentoVerde : COLOR.textoSecundario,
                          border: `1px solid ${esUsado ? COLOR.acentoVerdeBorde : COLOR.bordeSuave}`,
                        }}
                      >
                        {esUsado ? "🔍 " : ""}{termino}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {sumarios.length > 0 && actual && (
            <div ref={refCarrusel} style={{ marginTop: "2.5rem" }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: COLOR.textoSecundario, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Sumario {indiceActual + 1} de {sumarios.length}
              </p>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <BotonFlecha
                  direccion="←"
                  onClick={() => setIndiceActual((i) => Math.max(0, i - 1))}
                  disabled={indiceActual === 0}
                />

                <div style={{ flex: 1, background: COLOR.superficie, border: `1px solid ${COLOR.borde}`, borderRadius: 14, padding: "1.5rem", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.03em", textTransform: "uppercase", color: COLOR.textoSecundario, background: COLOR.fondo, border: `1px solid ${COLOR.bordeSuave}`, padding: "4px 10px", borderRadius: 6, display: "inline-block" }}>
                      {actual.materia} · {actual.codigoJuba}
                    </span>
                    {relevancias[actual.codigoJuba] !== undefined && (
                      <span style={{ fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 6, display: "inline-block", background: relevancias[actual.codigoJuba] >= 60 ? COLOR.acentoVerdeFondo : COLOR.fondo, color: relevancias[actual.codigoJuba] >= 60 ? COLOR.acentoVerde : COLOR.textoSecundario, border: `1px solid ${relevancias[actual.codigoJuba] >= 60 ? COLOR.acentoVerdeBorde : COLOR.bordeSuave}` }}>
                        {relevancias[actual.codigoJuba]}% relevancia
                      </span>
                    )}
                  </div>

                  <p style={{ fontWeight: 600, fontSize: 15, marginBottom: 10, lineHeight: 1.4 }}>
                    {actual.voces}
                  </p>
                  <p style={{ fontSize: 14, lineHeight: 1.65, color: "#3D3A33", marginBottom: 16 }}>
                    {actual.textoSumario}
                  </p>

                  <div style={{ borderTop: `1px solid ${COLOR.bordeSuave}`, paddingTop: 12, marginBottom: 18 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: COLOR.textoSecundario, marginBottom: 3 }}>
                      {actual.caratula}
                    </p>
                    <p style={{ fontSize: 12, color: COLOR.textoTerciario }}>
                      {actual.citaScba}
                    </p>
                  </div>

                  {esUltimo && estados[actual.codigoJuba] !== "pendiente" ? (
                    <button
                      onClick={reiniciarCarrusel}
                      style={{ width: "100%", padding: "0.7rem", fontSize: 14, fontWeight: 600, color: COLOR.texto, background: COLOR.fondo, border: `1px solid ${COLOR.borde}`, borderRadius: 8, cursor: "pointer" }}
                    >
                      ↺ Volver a revisar desde el principio
                    </button>
                  ) : (
                    <div style={{ display: "flex", gap: 10 }}>
                      <button
                        onClick={() => decidirEnCarrusel("descartado")}
                        style={{ flex: 1, padding: "0.7rem", fontSize: 14, fontWeight: 600, color: COLOR.acentoRojo, background: COLOR.acentoRojoFondo, border: `1px solid ${COLOR.acentoRojoBorde}`, borderRadius: 8, cursor: "pointer" }}
                      >
                        ✕ Descartar
                      </button>
                      <button
                        onClick={() => decidirEnCarrusel("guardado")}
                        style={{ flex: 1, padding: "0.7rem", fontSize: 14, fontWeight: 600, color: COLOR.acentoVerde, background: COLOR.acentoVerdeFondo, border: `1px solid ${COLOR.acentoVerdeBorde}`, borderRadius: 8, cursor: "pointer" }}
                      >
                        ✓ Me sirve
                      </button>
                    </div>
                  )}
                </div>

                <BotonFlecha
                  direccion="→"
                  onClick={() => setIndiceActual((i) => Math.min(sumarios.length - 1, i + 1))}
                  disabled={esUltimo}
                />
              </div>
            </div>
          )}

          {/* Lista de Sumarios Guardados */}
          {guardados.length > 0 && (
            <div style={{ marginTop: "2.5rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <p style={{ fontSize: 13, fontWeight: 600, color: COLOR.textoSecundario, textTransform: "uppercase", letterSpacing: "0.04em", margin: 0 }}>
                  Sumarios Guardados ({guardados.length})
                </p>
                <button
                  onClick={generarSugerencias}
                  disabled={cargandoSugerencias}
                  style={{
                    padding: "6px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    color: "#fff",
                    background: COLOR.acentoVerde,
                    border: "none",
                    borderRadius: 6,
                    cursor: "pointer"
                  }}
                >
                  {cargandoSugerencias ? "Procesando..." : "✨ Pedir Sugerencias al Asesor"}
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: "2rem" }}>
                {guardados.map((s) => (
                  <div key={s.codigoJuba} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: COLOR.acentoVerdeFondo, border: `1px solid ${COLOR.acentoVerdeBorde}`, borderRadius: 10, padding: "10px 14px" }}>
                    <div>
                      <p style={{ fontWeight: 600, fontSize: 13, color: COLOR.acentoVerde, margin: 0 }}>
                        {s.codigoJuba} — {s.voces}
                      </p>
                    </div>
                    <button
                      onClick={() => guardarEstado(s, "descartado")}
                      style={{ flexShrink: 0, width: 28, height: 28, borderRadius: 6, border: `1px solid ${COLOR.acentoVerdeBorde}`, background: COLOR.superficie, color: COLOR.acentoRojo, cursor: "pointer" }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sección de Sugerencias del Asesor */}
          {sugerencias.length > 0 && (
            <div ref={refSugerencias} style={{ marginTop: "2rem" }}>
              <p style={{ fontSize: 13, fontWeight: 600, color: COLOR.textoSecundario, marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                Sugerencias del Asesor Legal
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {sugerencias.map((sug) => {
                  const decision = estadosSugerencias[sug.id] || "pendiente";
                  return (
                    <div
                      key={sug.id}
                      style={{ 
                        background: COLOR.superficie, 
                        border: `1px solid ${decision === "agregar" ? COLOR.acentoVerdeBorde : decision === "descartar" ? COLOR.acentoRojoBorde : COLOR.borde}`, 
                        borderRadius: 10, 
                        padding: "1rem" 
                      }}
                    >
                      <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>"{sug.textoSugerido}"</p>
                      
                      <p style={{ fontSize: 12, fontFamily: "monospace", color: COLOR.texto, background: COLOR.fondo, border: `1px solid ${COLOR.bordeSuave}`, borderRadius: 6, padding: "6px 10px", marginBottom: 4 }}>
                        {sug.citaTextual}
                      </p>

                      {/* EXPLICACIÓN JURÍDICA RESTAURADA */}
                      {sug.explicacion && (
                        <p style={{ fontSize: 12, color: COLOR.textoSecundario, fontStyle: "italic", marginTop: 4, marginBottom: 12, paddingLeft: 4 }}>
                          💡 {sug.explicacion}
                        </p>
                      )}
                      
                      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                        <button onClick={() => decidirSugerencia(sug.id, "descartar")} style={{ flex: 1, padding: "0.45rem", fontSize: 12, fontWeight: 600, color: decision === "descartar" ? "#fff" : COLOR.acentoRojo, background: decision === "descartar" ? COLOR.acentoRojo : COLOR.acentoRojoFondo, border: `1px solid ${COLOR.acentoRojoBorde}`, borderRadius: 6, cursor: "pointer" }}>✕ Descartar</button>
                        <button onClick={() => decidirSugerencia(sug.id, "agregar")} style={{ flex: 1, padding: "0.45rem", fontSize: 12, fontWeight: 600, color: decision === "agregar" ? "#fff" : COLOR.acentoVerde, background: decision === "agregar" ? COLOR.acentoVerde : COLOR.acentoVerdeFondo, border: `1px solid ${COLOR.acentoVerdeBorde}`, borderRadius: 6, cursor: "pointer" }}>✓ Agregar</button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={aplicarSugerencias}
                disabled={cargandoEdicion || !sugerencias.some((s) => estadosSugerencias[s.id] === "agregar")}
                style={{ width: "100%", marginTop: 14, padding: "0.7rem", fontSize: 14, fontWeight: 600, color: "#fff", background: cargandoEdicion || !sugerencias.some((s) => estadosSugerencias[s.id] === "agregar") ? "#B8B3A1" : COLOR.acentoOscuro, border: "none", borderRadius: 8, cursor: "pointer" }}
              >
                {cargandoEdicion ? "Incoporando..." : "🤖 Incorporar todas las sugerencias marcadas"}
              </button>

              {/* Control de Versiones (VS Code Diff) */}
              {(textoEditado || escritoAbierto) && (
                <div ref={refComparacion} style={{ marginTop: "2.5rem" }}>
                  <p style={{ fontSize: 13, fontWeight: 600, color: COLOR.textoSecundario, marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    Control de Cambios (Estilo VS Code Diff)
                  </p>
                  
                  {textoEditado ? (
                    <div style={{ 
                      display: "grid", 
                      gridTemplateColumns: "1fr 1fr", 
                      gap: 16, 
                      background: "#1E1E1E", 
                      borderRadius: 12, 
                      padding: "1rem",
                      fontFamily: "Menlo, Monaco, Consolas, monospace",
                      fontSize: 13,
                      lineHeight: 1.6,
                      overflowX: "auto"
                    }}>
                      <div style={{ color: "#D4D4D4", whiteSpace: "pre-wrap" }}>
                        <div style={{ color: "#858585", borderBottom: "1px solid #333", paddingBottom: 6, marginBottom: 8, fontSize: 11, fontWeight: "bold" }}>TEXTO ORIGINAL</div>
                        {diffResultados.map((parte, idx) => {
                          if (parte.tipo === "agregado") return null;
                          return (
                            <span 
                              key={idx} 
                              style={{ 
                                background: parte.tipo === "eliminado" ? "rgba(255, 0, 0, 0.25)" : "transparent",
                                color: parte.tipo === "eliminado" ? "#FF7976" : "inherit",
                                textDecoration: parte.tipo === "eliminado" ? "line-through" : "none"
                              }}
                            >
                              {parte.texto}
                            </span>
                          );
                        })}
                      </div>

                      <div style={{ color: "#D4D4D4", whiteSpace: "pre-wrap", borderLeft: "1px solid #333", paddingLeft: 16 }}>
                        <div style={{ color: "#858585", borderBottom: "1px solid #333", paddingBottom: 6, marginBottom: 8, fontSize: 11, fontWeight: "bold" }}>TEXTO MODIFICADO</div>
                        {diffResultados.map((parte, idx) => {
                          if (parte.tipo === "eliminado") return null;
                          return (
                            <span 
                              key={idx} 
                              style={{ 
                                background: parte.tipo === "agregado" ? "rgba(0, 255, 0, 0.15)" : "transparent",
                                color: parte.tipo === "agregado" ? "#73C991" : "inherit",
                                fontWeight: parte.tipo === "agregado" ? "bold" : "normal"
                              }}
                            >
                              {parte.texto}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div style={{ background: COLOR.superficie, border: `1px solid ${COLOR.borde}`, borderRadius: 10, padding: "1rem", fontSize: 13, whiteSpace: "pre-wrap" }}>
                      {texto}
                    </div>
                  )}

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                    {!escritoAbierto && (
                      <button onClick={() => setMostrarGuardar(true)} style={{ padding: "0.55rem 1rem", fontSize: 13, fontWeight: 600, color: "#fff", background: COLOR.acentoOscuro, border: "none", borderRadius: 8, cursor: "pointer" }}>
                        💾 Guardar como Escrito Nuevo
                      </button>
                    )}
                    <button onClick={imprimirEscrito} style={{ padding: "0.55rem 1rem", fontSize: 13, fontWeight: 600, color: COLOR.texto, background: COLOR.superficie, border: `1px solid ${COLOR.borde}`, borderRadius: 8, cursor: "pointer" }}>
                      🖨️ Imprimir
                    </button>
                    <button onClick={exportarDocx} disabled={exportandoDocx} style={{ padding: "0.55rem 1rem", fontSize: 13, fontWeight: 600, color: COLOR.texto, background: COLOR.superficie, border: `1px solid ${COLOR.borde}`, borderRadius: 8, cursor: "pointer" }}>
                      {exportandoDocx ? "Generando..." : "⬇ Descargar Word"}
                    </button>
                    <button onClick={copiarAlPortapapeles} style={{ padding: "0.55rem 1rem", fontSize: 13, fontWeight: 600, color: copiado ? COLOR.acentoVerde : COLOR.texto, background: copiado ? COLOR.acentoVerdeFondo : COLOR.superficie, border: `1px solid ${copiado ? COLOR.acentoVerdeBorde : COLOR.borde}`, borderRadius: 8, cursor: "pointer" }}>
                      {copiado ? "✓ Copiado" : "📋 Copiar"}
                    </button>
                  </div>

                  {mostrarGuardar && (
                    <div style={{ marginTop: 12, background: COLOR.superficie, border: `1px solid ${COLOR.borde}`, borderRadius: 10, padding: "1rem", maxWidth: 400 }}>
                      <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>¿Cómo querés llamar a este escrito?</p>
                      <input
                        type="text"
                        value={tituloGuardar}
                        onChange={(e) => setTituloGuardar(e.target.value)}
                        placeholder="Ej: Demanda Pérez c/ García"
                        style={{ width: "100%", padding: "0.5rem 0.7rem", fontSize: 13, border: `1px solid ${COLOR.borde}`, borderRadius: 6, marginBottom: 10, boxSizing: "border-box" }}
                      />
                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => { setMostrarGuardar(false); setTituloGuardar(""); }} style={{ flex: 1, padding: "0.5rem", background: COLOR.fondo, border: `1px solid ${COLOR.borde}`, borderRadius: 6, cursor: "pointer" }}>Cancelar</button>
                        <button onClick={confirmarGuardarEscrito} disabled={guardandoEscrito || !tituloGuardar.trim()} style={{ flex: 1, padding: "0.5rem", fontSize: 13, fontWeight: 600, color: "#fff", background: COLOR.acentoOscuro, border: "none", borderRadius: 6, cursor: "pointer" }}>
                          {guardandoEscrito ? "Guardando..." : "Guardar"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* PESTAÑA: HISTORIAL */}
        <div style={{ display: pestanaActual === "escritos" ? "block" : "none" }}>
          <div style={{ background: COLOR.superficie, border: `1px solid ${COLOR.borde}`, borderRadius: 12, padding: "1.5rem" }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: "1rem" }}>Historial de Escritos Guardados</h2>
            
            {misEscritos.length === 0 ? (
              <p style={{ fontSize: 14, color: COLOR.textoSecundario, textAlign: "center", padding: "2rem 0" }}>
                Todavía no guardaste ningún escrito. Los que proceses y guardes desde el buscador aparecerán acá.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {misEscritos.map((escrito) => (
                  <div
                    key={escrito.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      background: escritoAbierto?.id === escrito.id ? COLOR.acentoVerdeFondo : COLOR.fondo,
                      border: `1px solid ${escritoAbierto?.id === escrito.id ? COLOR.acentoVerdeBorde : COLOR.bordeSuave}`,
                      borderRadius: 10,
                      padding: "12px 16px"
                    }}
                  >
                    <div style={{ flex: 1, cursor: "pointer" }} onClick={() => abrirEscritoGuardado(escrito)}>
                      <p style={{ fontSize: 14, fontWeight: 600, color: COLOR.texto, marginBottom: 2 }}>
                        {escrito.titulo}
                      </p>
                      <p style={{ fontSize: 12, color: COLOR.textoTerciario }}>
                        Última modificación: {new Date(escrito.actualizadoEn || Date.now()).toLocaleDateString('es-AR')}
                      </p>
                    </div>

                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        onClick={() => abrirEscritoGuardado(escrito)}
                        style={{ padding: "6px 12px", fontSize: 13, fontWeight: 600, borderRadius: 6, border: `1px solid ${COLOR.borde}`, background: COLOR.superficie, color: COLOR.texto, cursor: "pointer" }}
                      >
                        Abrir y Editar
                      </button>
                      <button
                        aria-label={`Eliminar ${escrito.titulo}`}
                        onClick={() => eliminarEscritoGuardado(escrito.id)}
                        style={{ width: 32, height: 32, borderRadius: 6, border: `1px solid ${COLOR.acentoRojoBorde}`, background: COLOR.acentoRojoFondo, color: COLOR.acentoRojo, cursor: "pointer", fontSize: 12 }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function BotonFlecha({
  direccion,
  onClick,
  disabled,
}: {
  direccion: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      aria-label={direccion === "←" ? "Anterior" : "Siguiente"}
      onClick={onClick}
      disabled={disabled}
      style={{
        flexShrink: 0,
        width: 38,
        height: 38,
        borderRadius: "50%",
        border: "1px solid #DDD8CC",
        background: disabled ? "#F0EEE6" : "#FFFFFF",
        color: disabled ? "#C2BEAF" : "#22201B",
        fontSize: 16,
        cursor: disabled ? "default" : "pointer",
      }}
    >
      {direccion}
    </button>
  );
}