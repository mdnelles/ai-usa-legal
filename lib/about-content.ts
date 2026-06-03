import type { Lang } from "./i18n";

export interface AboutSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface AboutPageContent {
  pageTitle: string;
  lead: string;
  sections: AboutSection[];
  aiCalloutTitle: string;
  aiCalloutBody: string[];
  diagramTitle: string;
  ctaSearch: string;
}

export const aboutContent: Record<Lang, AboutPageContent> = {
  en: {
    pageTitle: "About this application",
    lead:
      "Legal Opinion Search is a research interface for U.S. federal and state court materials. It does not host legal documents itself. Instead, it helps you query the public CourtListener database and, optionally, describe what you want in plain spoken language so an AI assistant can translate that intent into structured search parameters.",
    sections: [
      {
        id: "purpose",
        title: "Purpose",
        paragraphs: [
          "Court opinions and oral-argument metadata are spread across many courts, citation formats, and docket systems. This application gathers search, filtering, and result review in one place so you can move from a vague question (“wire fraud in the Ninth Circuit after 2015”) to a concrete CourtListener query without manually filling a dozen form fields.",
          "The goal is discovery and orientation: finding relevant cases, reading summaries and citations, and opening cluster detail when you need more context. It is not a substitute for reading the underlying opinions, validating citations, or professional legal judgment.",
        ],
      },
      {
        id: "data",
        title: "Where the data comes from",
        paragraphs: [
          "Search results, court lists, and opinion text are retrieved from the CourtListener REST API. Your browser talks to this application’s server; the server forwards authorized requests to CourtListener using an API token configured by the operator.",
          "Voice transcripts and clarification messages are sent to Anthropic’s API so Claude can interpret your words. Only the conversation text needed for mapping is transmitted—not full opinion PDFs or unrelated files from your device.",
        ],
      },
      {
        id: "manual",
        title: "Traditional (typed) search",
        paragraphs: [
          "You can search without using AI at all. The advanced form supports full-text queries, case names, citations, docket numbers, judges, courts, filing dates, precedential status, and sort order. Results appear as cards; selecting a card opens a detail drawer with cluster metadata and opinion excerpts.",
        ],
        bullets: [
          "Opinions and oral arguments are separate search modes.",
          "Court filters use CourtListener court IDs (for example, scotus, ca9, cal).",
          "Rate limits apply between CourtListener-backed requests to protect API quota.",
        ],
      },
      {
        id: "ai-role",
        title: "What the AI does (and does not do)",
        paragraphs: [
          "The AI layer is a query translator, not a legal analyst. It does not decide which cases win on the merits, predict outcomes, or provide legal advice. It does not search the internet or invent cases. After it produces structured parameters, the same CourtListener search pipeline runs as if you had typed the filters yourself.",
          "When you use voice search, your browser’s speech-recognition API converts audio to text locally (where supported). That transcript is sent to the server, which calls Claude (Anthropic Haiku) with a fixed system prompt. The model must return strict JSON in one of two forms:",
        ],
        bullets: [
          "mapped — enough information to search: a JSON object of CourtListener fields (keywords, case name, citation, court IDs, judge, date range, precedential flags, sort order).",
          "clarify — not enough information yet: a single follow-up question spoken back to you (for example, “What topic or statute are you interested in?”).",
        ],
      },
      {
        id: "ai-multiturn",
        title: "Multi-turn memory during voice search",
        paragraphs: [
          "Each time you speak or type a clarification, your message is appended to the running conversation. The model is instructed to treat every turn as additive: earlier facts are never discarded. If you first say “Supreme Court” and later say “wire fraud,” the combined intent becomes a search for wire fraud at SCOTUS—not a replacement of the court with the topic alone.",
          "This design reduces frustration when a first utterance is incomplete. Instead of failing silently or guessing wildly, the assistant asks one targeted question, then merges your answer with prior context before mapping.",
        ],
      },
      {
        id: "ai-mapping",
        title: "How Claude maps language to search fields",
        paragraphs: [
          "The system prompt describes CourtListener’s parameter schema and common court ID abbreviations (scotus, ca1–ca11, cadc, cafc, state courts such as cal and ny). The model extracts entities it recognizes: legal topics as keyword queries, party or case names, citations, courts, judges, and rough date language when you mention years or ranges.",
          "If your request is specific enough—for example, “410 U.S. 113” or “Roe v. Wade”—it maps immediately. If you only name a court or a broad area of law, it will usually ask for a narrowing fact rather than run an enormous unfiltered search.",
          "When mapping succeeds, you hear a short confirmation and the application automatically runs the search. You can still refine results with the manual form afterward.",
        ],
      },
      {
        id: "ai-limits",
        title: "Important limitations",
        paragraphs: [
          "Speech recognition quality depends on your browser, microphone, and accent. The AI only sees the transcript, not your tone or emphasis.",
          "Claude can mis-hear homophones, mis-parse unusual court names, or omit a constraint you forgot to say. Always verify critical research in the underlying sources.",
          "AI requests are rate-limited separately from CourtListener searches. Both services may throttle heavy use.",
        ],
        bullets: [
          "The AI never downloads or summarizes full opinion text on its own—that happens only after CourtListener returns result IDs you open in the detail panel.",
          "The AI does not retain memory across separate browser sessions; only the current voice conversation thread is sent.",
          "Responses are generated by a third-party model; behavior can vary slightly between queries.",
        ],
      },
      {
        id: "privacy",
        title: "Privacy and responsibility",
        paragraphs: [
          "Do not speak or type privileged or highly sensitive information you would not send to a cloud API provider. Operators should keep API keys secret and monitor usage on shared hosting.",
          "This tool is intended for legal research assistance. Confirm all citations and propositions against official reporters or trusted services before relying on them in filings or advice.",
        ],
      },
    ],
    aiCalloutTitle: "In one sentence",
    aiCalloutBody: [
      "You speak in ordinary language → the browser transcribes → Claude turns your words into CourtListener search parameters (asking a clarifying question if needed) → this app runs the search and shows the same results you would get from the form.",
    ],
    diagramTitle: "End-to-end flow (voice search)",
    ctaSearch: "Back to search",
  },
  es: {
    pageTitle: "Acerca de esta aplicación",
    lead:
      "Búsqueda de Opiniones Legales es una interfaz de investigación para materiales judiciales federales y estatales de EE. UU. No aloja documentos legales. Le ayuda a consultar la base pública de CourtListener y, opcionalmente, a describir en voz alta lo que busca para que un asistente de IA traduzca esa intención en parámetros de búsqueda estructurados.",
    sections: [
      {
        id: "purpose",
        title: "Propósito",
        paragraphs: [
          "Las opiniones y metadatos de argumentos orales están distribuidos en muchos tribunales, formatos de cita y expedientes. Esta aplicación reúne búsqueda, filtros y revisión de resultados para pasar de una pregunta vaga (“fraude electrónico en el Noveno Circuito después de 2015”) a una consulta concreta en CourtListener sin completar manualmente muchos campos.",
          "El objetivo es descubrimiento y orientación: encontrar casos relevantes, leer resúmenes y citas, y abrir el detalle del cluster cuando necesite más contexto. No sustituye leer las opiniones subyacentes, validar citas ni el juicio legal profesional.",
        ],
      },
      {
        id: "data",
        title: "Origen de los datos",
        paragraphs: [
          "Resultados, listas de tribunales y texto de opiniones provienen de la API REST de CourtListener. Su navegador habla con el servidor de esta aplicación; el servidor reenvía solicitudes autorizadas a CourtListener con un token configurado por el operador.",
          "Las transcripciones de voz y mensajes de aclaración se envían a la API de Anthropic para que Claude interprete sus palabras. Solo se transmite el texto de la conversación necesario para el mapeo—no PDFs de opiniones ni otros archivos de su dispositivo.",
        ],
      },
      {
        id: "manual",
        title: "Búsqueda tradicional (escrita)",
        paragraphs: [
          "Puede buscar sin usar IA. El formulario avanzado admite consultas de texto completo, nombres de casos, citas, números de expediente, jueces, tribunales, fechas, estado precedencial y orden. Los resultados aparecen como tarjetas; al seleccionar una se abre un panel con metadatos y extractos.",
        ],
        bullets: [
          "Opiniones y argumentos orales son modos de búsqueda separados.",
          "Los filtros de tribunal usan IDs de CourtListener (por ejemplo, scotus, ca9, cal).",
          "Hay límites de frecuencia entre solicitudes a CourtListener para proteger la cuota de la API.",
        ],
      },
      {
        id: "ai-role",
        title: "Qué hace la IA (y qué no hace)",
        paragraphs: [
          "La capa de IA es un traductor de consultas, no un analista jurídico. No decide méritos, no predice resultados ni ofrece asesoría legal. No busca en internet ni inventa casos. Tras producir parámetros estructurados, se ejecuta el mismo flujo de búsqueda de CourtListener que si hubiera escrito los filtros usted mismo.",
          "Con búsqueda por voz, el reconocimiento de voz del navegador convierte audio a texto localmente (donde esté disponible). La transcripción se envía al servidor, que llama a Claude (Anthropic Haiku) con un prompt fijo. El modelo debe devolver JSON estricto en una de dos formas:",
        ],
        bullets: [
          "mapped — información suficiente: objeto JSON de campos de CourtListener (palabras clave, nombre del caso, cita, tribunales, juez, fechas, banderas precedenciales, orden).",
          "clarify — información insuficiente: una pregunta de seguimiento que se lee en voz alta (por ejemplo, “¿Qué tema o estatuto le interesa?”).",
        ],
      },
      {
        id: "ai-multiturn",
        title: "Memoria de varios turnos en búsqueda por voz",
        paragraphs: [
          "Cada vez que habla o escribe una aclaración, su mensaje se añade a la conversación. El modelo debe tratar cada turno como aditivo: los hechos anteriores no se descartan. Si primero dice “Corte Suprema” y luego “fraude electrónico”, la intención combinada es buscar fraude electrónico en SCOTUS.",
          "Esto reduce la frustración cuando la primera frase es incompleta. En lugar de fallar en silencio o adivinar, el asistente hace una pregunta concreta y fusiona su respuesta con el contexto previo antes de mapear.",
        ],
      },
      {
        id: "ai-mapping",
        title: "Cómo Claude mapea el lenguaje a campos de búsqueda",
        paragraphs: [
          "El prompt del sistema describe el esquema de parámetros de CourtListener y abreviaturas de tribunales (scotus, ca1–ca11, cadc, cafc, tribunales estatales como cal y ny). El modelo extrae entidades: temas como palabras clave, partes o nombres de casos, citas, tribunales, jueces y fechas aproximadas.",
          "Si su solicitud es específica—por ejemplo, “410 U.S. 113” o “Roe v. Wade”—mapea de inmediato. Si solo nombra un tribunal o un área amplia, suele pedir un dato más antes de ejecutar una búsqueda enorme sin filtrar.",
          "Cuando el mapeo tiene éxito, escucha una confirmación breve y la aplicación ejecuta la búsqueda automáticamente. Puede refinar después con el formulario manual.",
        ],
      },
      {
        id: "ai-limits",
        title: "Limitaciones importantes",
        paragraphs: [
          "La calidad del reconocimiento de voz depende del navegador, micrófono y acento. La IA solo ve la transcripción.",
          "Claude puede confundir homófonos, malinterpretar nombres de tribunales poco comunes u omitir restricciones que no mencionó. Verifique siempre la investigación crítica en las fuentes subyacentes.",
          "Las solicitudes de IA tienen límites de frecuencia aparte de las búsquedas en CourtListener. Ambos servicios pueden limitar uso intensivo.",
        ],
        bullets: [
          "La IA no descarga ni resume por sí sola el texto completo de opiniones—eso ocurre cuando usted abre resultados en el panel de detalle.",
          "La IA no conserva memoria entre sesiones del navegador; solo se envía el hilo actual de voz.",
          "Las respuestas las genera un modelo de terceros; el comportamiento puede variar ligeramente.",
        ],
      },
      {
        id: "privacy",
        title: "Privacidad y responsabilidad",
        paragraphs: [
          "No diga información privilegiada o muy sensible que no enviaría a un proveedor de API en la nube. Los operadores deben mantener secretas las claves de API y monitorear el uso en servidores compartidos.",
          "Esta herramienta es para asistencia en investigación legal. Confirme todas las citas y proposiciones en reporteros oficiales o servicios confiables antes de usarlas en escritos o consejos.",
        ],
      },
    ],
    aiCalloutTitle: "En una frase",
    aiCalloutBody: [
      "Usted habla en lenguaje natural → el navegador transcribe → Claude convierte sus palabras en parámetros de CourtListener (preguntando si falta información) → esta aplicación ejecuta la búsqueda y muestra los mismos resultados que el formulario.",
    ],
    diagramTitle: "Flujo de extremo a extremo (búsqueda por voz)",
    ctaSearch: "Volver a la búsqueda",
  },
};

export const aboutFlowSteps = {
  en: {
    ariaLabel: "Voice search flow from speech to results",
    footnote: "Dashed path: if Claude returns clarify, you answer and the loop repeats before search runs.",
    nodes: [
      {
        id: "speak",
        step: "1",
        title: "You speak",
        caption: "Microphone in browser",
        highlight: false,
      },
      {
        id: "stt",
        step: "2",
        title: "Speech-to-text",
        caption: "Browser API → transcript",
        highlight: false,
      },
      {
        id: "ai",
        step: "3",
        title: "Claude (Anthropic)",
        caption: "Maps words → JSON params or asks one clarifying question",
        highlight: true,
      },
      {
        id: "search",
        step: "4",
        title: "CourtListener API",
        caption: "Opinions / oral arguments",
        highlight: false,
      },
      {
        id: "results",
        step: "5",
        title: "Results in app",
        caption: "Cards, detail panel, citations",
        highlight: false,
      },
    ],
  },
  es: {
    ariaLabel: "Flujo de búsqueda por voz desde el habla hasta resultados",
    footnote: "Si Claude devuelve clarify, responde y el ciclo se repite antes de buscar.",
    nodes: [
      {
        id: "speak",
        step: "1",
        title: "Usted habla",
        caption: "Micrófono en el navegador",
        highlight: false,
      },
      {
        id: "stt",
        step: "2",
        title: "Voz a texto",
        caption: "API del navegador → transcripción",
        highlight: false,
      },
      {
        id: "ai",
        step: "3",
        title: "Claude (Anthropic)",
        caption: "Mapea palabras → JSON o una pregunta de aclaración",
        highlight: true,
      },
      {
        id: "search",
        step: "4",
        title: "API CourtListener",
        caption: "Opiniones / argumentos orales",
        highlight: false,
      },
      {
        id: "results",
        step: "5",
        title: "Resultados",
        caption: "Tarjetas, panel, citas",
        highlight: false,
      },
    ],
  },
} as const;
