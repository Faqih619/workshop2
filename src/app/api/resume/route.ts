import { NextResponse } from "next/server";
import { generateGeminiJson } from "@/lib/ai/gemini";

export async function POST(req: Request) {
  try {
    const { studentProfile, selectedAchievements, targetOpportunity, tone } = await req.json();

    const prompt = `You are an expert ATS Resume Writer and Career Coach. 
Transform the student's raw data into a professional, polished, ATS-compliant resume section.
Tone: ${tone || "Professional"}.

Student Profile: ${JSON.stringify(studentProfile)}
Target Opportunity: ${JSON.stringify(targetOpportunity || { title: "Software Engineer" })}
Selected Achievements (Mix of Employer Deliverables and GitHub Repositories): ${JSON.stringify(selectedAchievements)}

Rules:
1. Professional Summary: Write a compelling 3-4 sentence professional summary tailored to the target role.
2. Project Title Cleanup: If an item is a GitHub repository (type "github"), convert its raw technical repo name (e.g., "Smart-Waste-Classifier" or "BIMS_Mini_Project_DSA") into a professional, human-readable Project Title (e.g., "Smart Waste Classification & Sorting System" or "Data Structures & Algorithms Mini-Project Portfolio").
3. Bullet Points: Provide 2-3 strong, impact-driven bullet points starting with action verbs (e.g., "Architected", "Developed", "Optimized") for each item.

Return ONLY raw JSON matching this exact structure:
{
  "professionalSummary": "string",
  "enhancedAchievements": [
    {
      "id": "string",
      "professionalTitle": "string",
      "bulletPoints": ["string", "string"]
    }
  ]
}`;

    const aiData = await generateGeminiJson<any>(prompt);
    return NextResponse.json(aiData);
  } catch (error) {
    console.error("Resume AI Error:", error);
    return NextResponse.json(
      { error: "AI resume drafting service is temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }
}