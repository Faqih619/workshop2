export type RequiredSkillItem = {
  skill: string;
  required_level: number;
};

export type Opportunity = {
  opportunity_id: string;
  title: string;
  department: string | null;
  opportunity_type: string | null;
  description: string | null;
  qualifications?: string | null;
  required_skills: RequiredSkillItem[];
};

export type StudentSkill = {
  skill: string;
  level: number;
};

export type SkillComparison = {
  skill: string;
  userLevel: number;
  requiredLevel: number;
};

export type ActionStep = {
  title: string;
  description: string;
};

export type LearningResource = {
  title: string;
  meta: string;
  skill: string;
  time: string;
  priority: string;
  actionLabel: string;
  url: string;
};

export type AnalysisView = {
  opportunityId: string;
  roleTitle: string;
  companyAndType: string;
  currentMatch: number;
  potentialMatch: number;
  skillGapsCount: number;
  updatedAt: string;
  skillsComparison: SkillComparison[];
  actionPlan: {
    priorityLabel: string;
    steps: ActionStep[];
    estimatedHours: number;
  };
  recommendedResources: LearningResource[];
};