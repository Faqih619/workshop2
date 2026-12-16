export type GitHubProject = {
  project_id: string;
  user_id: string;
  repo_url: string;
  repo_name: string;
  description: string | null;
  detected_tools: string[];
  languages: { name: string; percent: number }[];
  stars: number;
  file_count: number;
  last_updated: string | null;
};

export type VerifiedEmployerDeliverable = {
  deliverable_id: string;
  application_id: string;
  opportunity_id: string;
  title: string;
  organization: string;
  opportunity_type: string;
  rating: number | null;
  employer_feedback: string | null;
  verified_flag: boolean;
  file_url: string | null;
};

export type PendingDeliverable = {
  deliverable_id: string;
  title: string;
  organization: string;
};

export type PortfolioStats = {
  totalVerifiedRecords: number;
  portfolioScore: number;
  averageRating: string;
  totalBadges: number;
  careerReadiness: number | null;
};