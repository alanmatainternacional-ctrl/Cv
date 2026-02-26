import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const { pdfBase64, region } = req.body;

    if (!pdfBase64) {
      res.status(400).json({ error: "PDF base64 required" });
      return;
    }

    // Llama a Claude para analizar el CV
    const analysisPrompt = `Analiza este CV de un arquitecto que quiere trabajar en el extranjero (región: ${region}).

Proporciona EXACTAMENTE este formato JSON (sin markdown, sin explicación adicional):

{
  "score": [0-100],
  "name": "nombre detectado o vacío",
  "experience_years": [número],
  "seniority": "junior/mid/senior",
  "feedback": [
    {
      "section": "Encabezado (Nombre, Ubicación, Contacto)",
      "status": "✓/✗",
      "issue": "qué está mal o falta",
      "fix": "cómo arreglarlo"
    },
    {
      "section": "Resumen Profesional",
      "status": "✓/✗",
      "issue": "qué está mal o falta",
      "fix": "cómo arreglarlo"
    },
    {
      "section": "Experiencia Laboral",
      "status": "✓/✗",
      "issue": "qué está mal o falta",
      "fix": "cómo arreglarlo"
    },
    {
      "section": "Educación",
      "status": "✓/✗",
      "issue": "qué está mal o falta",
      "fix": "cómo arreglarlo"
    },
    {
      "section": "Skills & Herramientas",
      "status": "✓/✗",
      "issue": "qué está mal o falta",
      "fix": "cómo arreglarlo"
    },
    {
      "section": "Idiomas",
      "status": "✓/✗",
      "issue": "qué está mal o falta",
      "fix": "cómo arreglarlo"
    }
  ],
  "strengths": ["fortaleza 1", "fortaleza 2"],
  "weaknesses": ["debilidad 1", "debilidad 2"],
  "job_recommendations": [
    {
      "company": "nombre empresa",
      "role": "título del rol",
      "why": "por qué es buena para este perfil",
      "region": "${region}"
    }
  ],
  "next_steps": ["paso 1", "paso 2", "paso 3"]
}

Tono: Sé directo, sin humo, sin coach. Como alguien que ya hizo el camino.`;

    const message = await client.messages.create({
      model: "claude-opus-4-20250805",
      max_tokens: 2000,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "document",
              source: {
                type: "base64",
                media_type: "application/pdf",
                data: pdfBase64,
              },
            },
            {
              type: "text",
              text: analysisPrompt,
            },
          ],
        },
      ],
    });

    // Extrae el JSON de la respuesta
    const responseText =
      message.content[0].type === "text" ? message.content[0].text : "";

    // Intenta parsear JSON
    let analysis;
    try {
      // Busca el JSON en la respuesta (por si hay texto adicional)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      } else {
        analysis = JSON.parse(responseText);
      }
    } catch (e) {
      console.error("JSON parse error:", e);
      res.status(500).json({
        error: "Failed to parse Claude response",
        raw: responseText,
      });
      return;
    }

    res.status(200).json(analysis);
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: error.message });
  }
}
