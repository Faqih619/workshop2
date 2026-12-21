export type ResumeProfile = {
  full_name: string;
  email: string;
  university: string;
  matric_no: string;
  faculty: string;
  academic_year: string;
  bio_summary: string;
  github_profile?: string;
};

export type VerifiedItem = {
  id: string;
  type: "employer" | "github";
  title: string;
  organization: string;
  dateOrPeriod: string;
  description: string;
  toolsOrRating: string;
  selected: boolean;
  bulletPoints?: string[];
};

export type OpportunityOption = {
  opportunity_id: string;
  title: string;
  department: string | null;
};