PROFILE = {
    "name": "Esteban",
    "role": "Software engineer",
    "headline": "Me gusta entender cómo funciona todo el sistema.",
    "intro": (
        "Diseño bases de datos, construyo el backend y el frontend, armo flujos de datos en tiempo real, "
        "llevo modelos predictivos a producción y me encargo del despliegue. "
        "En cada proyecto cuento qué decidí y por qué."
    ),
    "github_url": "https://github.com/Ossarce",
}

PROJECTS = [
    {
        "slug": "prediccion-de-fallas",
        "title": "De una predicción a una decisión",
        "kind": "case_study",
        "summary": "Qué hace útil una predicción en la operación: llegar a tiempo y ayudar a decidir qué revisar primero.",
        "intro": (
            "Una predicción no es útil solo porque sea acertada. También tiene que llegar a tiempo y ayudar "
            "a decidir qué revisar primero. Este caso se centra en ese equilibrio, sin describir la implementación."
        ),
        "highlights": [
            "Una señal vale por la decisión que permite tomar",
            "La urgencia determina cómo y cuándo conviene avisar",
        ],
        "sections": [
            (
                "El problema",
                "Tener una estimación de riesgo no resuelve por sí solo qué hacer con ella. Quien recibe una alerta "
                "necesita distinguir qué merece atención ahora y qué puede esperar. La pregunta es qué cambia "
                "para esa persona si la información llega tarde o sin contexto.",
            ),
        ],
        "decisions": [
            {
                "title": "Qué mostrar junto con una predicción",
                "rationale": "Una alerta debería ayudar a decidir qué revisar, no solo entregar un valor.",
                "options": [
                    ("Mostrar solo el nivel de riesgo", ["La información es breve", "Todavía hay que interpretar qué hacer con ella"], False),
                    ("Dar contexto para priorizar", ["Ayuda a distinguir lo urgente", "Hay que cuidar qué información se muestra primero"], True),
                ],
            },
            {
                "title": "Cuándo comunicar un cambio",
                "rationale": "El costo de esperar depende de si todavía se puede actuar. No todo cambio merece interrumpir a alguien.",
                "options": [
                    ("Revisar en intervalos fijos", ["Es suficiente cuando esperar no cambia la decisión"], False),
                    ("Priorizar los cambios que requieren acción", ["Da más margen cuando el tiempo importa", "Hay que evitar avisos que no cambian lo que se hace"], True),
                ],
            },
        ],
    },
    {
        "slug": "curvia",
        "title": "Curvia",
        "summary": "Evaluación antropométrica pediátrica para nutricionistas, con datos de pacientes cifrados de extremo a extremo.",
        "intro": "Herramienta web para nutricionistas que evalúan a niños, niñas y adolescentes de 5 a 19 años.",
        "highlights": [
            "Calculadora pública: IMC, talla y peso para la edad, con z-score y percentil",
            "Fichas de pacientes con cifrado de extremo a extremo",
            "App instalable que funciona sin internet",
            "Referencias OMS 2007, MINSAL y CDC",
        ],
        "technologies": ["JavaScript", "Supabase", "Cloudflare Workers"],
        "cover": "curvia.webp",
        "cover_alt": "Gráfico de IMC para la edad con las curvas de referencia y el punto del paciente",
        "gallery": [
            ("curvia-1.webp", "Calculadora de Curvia con el IMC para la edad de una niña según la norma MINSAL", ""),
            ("curvia-2.webp", "La misma calculadora con las curvas CDC 2000 y el IMC extendido para un caso de obesidad severa", ""),
        ],
    },
    {
        "slug": "apacheta",
        "title": "Apacheta",
        "summary": "Mapa de zonas de escalada con sectores, rutas, topos interactivos y blog.",
        "intro": "Plataforma para descubrir lugares de escalada: sectores, zonas, boulders y vías con su grado, más un blog.",
        "highlights": [
            "Mapa con agrupación de sectores",
            "Topos interactivos en SVG, editables por la comunidad",
            "Historial de cambios con reversión",
            "Imágenes en WebP sobre Cloudflare R2",
        ],
        "technologies": ["Laravel", "PostgreSQL", "Cloudflare R2", "Leaflet"],
        "cover": "apacheta.webp",
        "cover_alt": "Portada de Apacheta: sectores de escalada documentados por quienes los escalan",
        "gallery": [
            ("apacheta-1.webp", "Portada de Apacheta: sectores de escalada documentados por quienes los escalan", ""),
            ("apacheta-2.webp", "Listado de sectores con filtros por tipo de escalada, acceso y región", ""),
            ("apacheta-3.webp", "Ficha del sector Piedra Rajada", ""),
        ],
        "decisions": [
            {
                "title": "Líneas del topo como datos, no dibujadas en la foto",
                "rationale": "Una vía nueva no debería obligar a rehacer la foto.",
                "options": [
                    ("Líneas dibujadas en la imagen", ["Cada cambio obliga a rehacer la foto",
                                                       "No se puede auditar una línea por separado"], False),
                    ("Líneas vectoriales en SVG", ["Se editan, auditan y revierten por separado",
                                                   "Independientes de la resolución de la foto"], True),
                ],
            },
            {
                "title": "Imágenes en Cloudflare R2",
                "rationale": "Las imágenes no deberían atar el proyecto a un servidor.",
                "options": [
                    ("Disco del hosting", ["Consume la cuota del hosting",
                                           "Complica respaldos y cambios de servidor"], False),
                    ("Cloudflare R2", ["Compatible con S3", "Separa las imágenes del servidor"], True),
                ],
            },
        ],
    },
    {
        "slug": "puqis",
        "title": "Puqis",
        "summary": "Cuidados de una mascota compartidos en familia: comidas, vacunas y controles, offline y en tiempo real.",
        "intro": "Los cuidados de Pucca, nuestra salchicha: comidas, vacunas, controles y peso, compartidos en familia.",
        "highlights": [
            "Primero local: funciona sin conexión",
            "Sincronización en tiempo real entre celulares",
            "Controles ordenados por urgencia",
            "App instalable",
        ],
        "technologies": ["JavaScript", "Supabase Realtime", "IndexedDB", "Cloudflare Workers"],
        "cover": "puqis.webp",
        "cover_alt": "Ficha de Pucca en la app, con sus controles ordenados por urgencia",
        "gallery": [
            ("puqis-1.webp", "Pantalla Hoy: comidas del día y recordatorios ordenados por urgencia", ""),
            ("puqis-2.webp", "Carnet de Pucca con el último y el próximo control de cada cuidado", ""),
            ("puqis-3.webp", "Comida: saco actual, fecha estimada en que se acaba y últimos 7 días", ""),
            ("puqis-4.webp", "Historial y evolución del peso, en tema oscuro", ""),
        ],
    },
]
