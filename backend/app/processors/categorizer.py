# SPDX-License-Identifier: MIT
# Copyright (c) 2026 bREIIn Contributors
"""
Mock category assigner — classifies content into a main_category
and subcategories based on simple keyword matching.

Replace with a real ML/LLM classifier when ready.
"""

import re

_CATEGORIES: dict[str, list[str]] = {
    "Tecnología": [
        "react", "python", "javascript", "typescript", "código", "code",
        "programación", "api", "software", "hardware", "ia", "inteligencia artificial",
        "machine learning", "deep learning", "devops", "cloud", "docker", "kubernetes",
        "git", "base de datos", "database", "frontend", "backend", "framework",
        "linux", "windows", "app", "aplicación", "desarrollo", "deploy",
        "ai", "gpt", "llm", "openai", "modelo", "algorithm",
    ],
    "Marketing": [
        "marketing", "contenido", "campaña", "seo", "redes sociales",
        "social media", "branding", "marca", "publicidad", "ads", "funnel",
        "conversión", "engagement", "audiencia", "tráfico", "email",
        "newsletter", "influencer", "estrategia de contenido",
    ],
    "Finanzas": [
        "finanzas", "presupuesto", "inversión", "ingresos", "gastos",
        "balance", "contabilidad", "factura", "impuestos", "roi", "arr",
        "revenue", "beneficio", "coste", "precio", "banco", "crédito",
    ],
    "Diseño": [
        "diseño", "figma", "wireframe", "ui", "ux", "prototipo",
        "mockup", "interfaz", "visual", "tipografía", "color", "layout",
        "sketch", "adobe", "photoshop", "illustrator", "responsive",
    ],
    "Desarrollo Personal": [
        "liderazgo", "productividad", "hábitos", "motivación", "coaching",
        "crecimiento personal", "aprendizaje", "curso", "libro", "resumen",
        "mindset", "meditación", "bienestar", "objetivos personales",
        "feedback", "soft skills",
    ],
    "Recursos Humanos": [
        "rrhh", "recursos humanos", "candidato", "entrevista", "contratación",
        "onboarding", "equipo", "talento", "cultura", "evaluación",
        "desempeño", "nómina", "vacaciones", "satisfacción",
    ],
}

# Subcategory keywords — finer-grained within main categories
_SUBCATEGORIES: dict[str, list[str]] = {
    # Tecnología
    "Inteligencia Artificial": ["ia", "inteligencia artificial", "ai", "gpt", "llm", "machine learning", "deep learning", "modelo"],
    "Desarrollo Web": ["react", "javascript", "typescript", "frontend", "backend", "html", "css", "web", "next"],
    "DevOps": ["devops", "docker", "kubernetes", "ci/cd", "deploy", "cloud", "aws", "gcp", "azure"],
    "Bases de Datos": ["base de datos", "database", "sql", "mongodb", "postgres", "redis"],
    # Marketing
    "SEO": ["seo", "posicionamiento", "keywords", "search engine"],
    "Redes Sociales": ["redes sociales", "social media", "instagram", "twitter", "linkedin", "tiktok"],
    "Email Marketing": ["email", "newsletter", "mailing"],
    # Finanzas
    "Presupuestos": ["presupuesto", "budget", "gastos", "coste"],
    "Inversiones": ["inversión", "roi", "acciones", "fondos"],
    # Diseño
    "UI/UX": ["ui", "ux", "interfaz", "experiencia de usuario", "usabilidad"],
    "Prototipado": ["wireframe", "prototipo", "mockup", "figma", "sketch"],
    # Desarrollo Personal
    "Liderazgo": ["liderazgo", "líder", "coaching", "gestión de equipos"],
    "Productividad": ["productividad", "hábitos", "gestión del tiempo", "organización"],
    # Recursos Humanos
    "Selección": ["candidato", "entrevista", "contratación", "recruiting"],
    "Cultura": ["cultura", "equipo", "satisfacción", "bienestar"],
}


def classify(content: str, metadata: dict | None = None) -> dict:
    """
    Return ``{"main_category": str, "subcategories": list[str]}``.

    Uses simple keyword matching as a placeholder.
    """
    text = (content or "").lower()
    # Also include metadata values for richer matching
    if metadata:
        for v in metadata.values():
            if isinstance(v, str):
                text += " " + v.lower()

    # Score main categories
    scores: dict[str, int] = {}
    for cat, keywords in _CATEGORIES.items():
        score = sum(1 for kw in keywords if re.search(r"\b" + re.escape(kw) + r"\b", text))
        if score > 0:
            scores[cat] = score

    main_category = max(scores, key=scores.get) if scores else "General"

    # Score subcategories
    subs: list[str] = []
    for sub, keywords in _SUBCATEGORIES.items():
        if any(re.search(r"\b" + re.escape(kw) + r"\b", text) for kw in keywords):
            subs.append(sub)

    return {
        "main_category": main_category,
        "subcategories": subs[:5],  # cap at 5
    }
