export type GitHubLanguage = {
  name: string;
  percent: number;
};

export type GitHubProject = {
  project_id: string;
  user_id: string;
  repo_url: string;
  repo_name: string;
  description: string | null;
  detected_tools: string[];
  languages: GitHubLanguage[];
  stars: number;
  file_count: number;
  last_updated: string | null;
};

export type StudentApplication = {
  application_id: string;
  opportunity_id: string;
  status: string | null;
  opportunity_title: string;
  opportunity_type: string | null;
  department: string | null;
  start_date: string | null;
  end_date: string | null;
  duration_hours: number | null;
};

export type MilestoneOption = {
  milestone_id: string;
  title: string;
  opportunity_id: string;
};

export type DeliverableRecord = {
  deliverable_id: string;
  file_url: string | null;
  submission_status: string | null;
  rating: number | null;
  employer_feedback: string | null;
  verified_flag: boolean | null;
  milestone_id: string | null;
  application_id: string | null;
};

export type EvidenceItem = {
  id: string;
  kind: "file" | "link";
  label: string;
  url?: string;
  file?: File;
  sizeText?: string;
};