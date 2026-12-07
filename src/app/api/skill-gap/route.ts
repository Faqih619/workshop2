import { NextResponse } from "next/server";
import { generateGeminiJson } from "@/lib/ai/gemini";

type SkillComparison = {
  skill: string;
  userLevel: number;
  requiredLevel: number;
};

export async function POST(req: Request) {
  try {
    const { studentSkills, opportunity } = await req.json();

    const prompt = `Compare student skills (1-5 scale) with opportunity requirements.
Student: ${JSON.stringify(studentSkills)}
Role: ${opportunity.title}
Description: ${opportunity.description || ""}
Qualifications: ${opportunity.qualifications || ""}
Required Skills: ${JSON.stringify(opportunity.required_skills || [])}

Rules:
- ONLY include skills required by the Role in skillsComparison (do NOT include unrelated student skills and do NOT penalize extra unrelated skills).
- Use the exact required_level from Required Skills (or infer 1-5 if empty).
- Set userLevel to 0 if the student does not have that required skill.
- Create 1 actionPlan step for each missing/underdeveloped skill (userLevel < requiredLevel, up to 4 steps).

Return ONLY raw JSON (no markdown):
{
  "skillsComparison": [{ "skill": "string", "userLevel": number, "requiredLevel": number }],
  "actionPlan": {
    "priorityLabel": "HIGH PRIORITY",
    "steps": [{ "title": "string", "description": "string" }],
    "estimatedHours": number
  },
  "recommendedResources": [
    { "title": "string", "meta": "string", "skill": "string", "time": "string", "priority": "High", "actionLabel": "Start learning", "url": "string" }
  ]
}`;

    const aiData = await generateGeminiJson<any>(prompt);
    const comparisons: SkillComparison[] = Array.isArray(aiData.skillsComparison)
      ? aiData.skillsComparison
      : [];

    // Calculate exact match % in code so unrelated skills NEVER lower the score
    let currentMatch = 0;
    let potentialMatch = 0;
    let skillGapsCount = 0;

    if (comparisons.length > 0) {
      const totalScore = comparisons.reduce((sum, item) => {
        const reqLvl = Math.max(1, Number(item.requiredLevel) || 1);
        const usrLvl = Math.max(0, Number(item.userLevel) || 0);
        if (usrLvl < reqLvl) skillGapsCount++;
        return sum + Math.min(usrLvl, reqLvl) / reqLvl;
      }, 0);

      currentMatch = Math.round((totalScore / comparisons.length) * 100);

      // Potential match if the student closes the action plan gaps (up to 4 gaps)
      const gapsClosedLimit = Math.max(1, aiData.actionPlan?.steps?.length || 4);
      let gapsClosed = 0;
      const potentialTotal = comparisons.reduce((sum, item) => {
        const reqLvl = Math.max(1, Number(item.requiredLevel) || 1);
        const usrLvl = Math.max(0, Number(item.userLevel) || 0);
        if (usrLvl < reqLvl && gapsClosed < gapsClosedLimit) {
          gapsClosed++;
          return sum + 1;
        }
        return sum + Math.min(usrLvl, reqLvl) / reqLvl;
      }, 0);

      potentialMatch = Math.round((potentialTotal / comparisons.length) * 100);
    }

    if (comparisons.length > 0 && skillGapsCount === 0) {
      aiData.actionPlan = {
        priorityLabel: "READY TO APPLY",
        steps: [
          {
            title: "You're good to go!",
            description:
              "Your current skills meet or exceed every requirement for this opportunity. You are ready to apply!",
          },
        ],
        estimatedHours: 0,
      };
      aiData.recommendedResources = [];
    }
    
    return NextResponse.json({
      ...aiData,
      currentMatch,
      potentialMatch,
      skillGapsCount,
    });
  } catch (error) {
    console.error("Gemini API Error:", error);
    return NextResponse.json(
      { error: "AI service is temporarily unavailable. Please try again." },
      { status: 503 }
    );
  }
}