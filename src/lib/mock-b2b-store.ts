export type CompanyStatus = "pending" | "approved" | "rejected";
export type StaffRole = "hr_admin" | "recruiter";
export type StaffStatus = "active" | "pending" | "rejected" | "deactivated";

export type MockCompany = {
  company_id: string;
  company_name: string;
  ssm_number: string;
  industry: string;
  website: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  status: CompanyStatus;
  hr_email: string | null;
  hr_temp_password: string | null;
  created_at: string;
};

export type MockStaffMember = {
  staff_member_id: string;
  company_id: string;
  full_name: string;
  email: string;
  staff_no: string;
  job_title: string;
  role: StaffRole;
  status: StaffStatus;
  temp_password: string | null;
  created_at: string;
};

export type MockCompanyOpportunity = {
  opportunity_id: string;
  company_id: string;
  title: string;
  category: string;
  posted_by_name: string;
  posted_by_staff_no: string;
  location: string;
  arrangement: string;
  applicants_count: number;
  status: "open" | "draft" | "closed";
  deadline: string;
  description: string;
};

export type MockB2BState = {
  companies: MockCompany[];
  staff: MockStaffMember[];
  opportunities: MockCompanyOpportunity[];
};

const STORAGE_KEY = "skillbridge_b2b_prototype_v2";

const toEmailPrefix = (companyName: string) => {
  const firstWord = companyName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)[0];
  return firstWord || "company";
};

const toTempPassword = (prefix: string) => {
  const cap = prefix.charAt(0).toUpperCase() + prefix.slice(1);
  return `${cap}@2026!`;
};

export const INITIAL_B2B_STATE: MockB2BState = {
  companies: [
    {
      company_id: "COMP-001",
      company_name: "Petronas Digital Sdn. Bhd.",
      ssm_number: "201901012345 (1321673-X)",
      industry: "Energy & Digital Technology",
      website: "https://www.petronas.com",
      contact_name: "Nurul Aina Binti Aziz",
      contact_email: "aina.aziz@petronas.com.my",
      contact_phone: "+60 3-2051 5000",
      status: "approved",
      hr_email: "petronasHR@skillbridge.my",
      hr_temp_password: "Petronas@2026!",
      created_at: "2026-12-01T09:00:00Z",
    },
    {
      company_id: "COMP-002",
      company_name: "Nexora Technologies Sdn. Bhd.",
      ssm_number: "202201045678 (1491375-K)",
      industry: "Software & Cloud Engineering",
      website: "https://nexora.com.my",
      contact_name: "Daniel Lim Wei Jie",
      contact_email: "daniel.lim@nexora.com.my",
      contact_phone: "+60 3-7722 8890",
      status: "pending",
      hr_email: null,
      hr_temp_password: null,
      created_at: "2026-12-04T14:30:00Z",
    },
  ],
  staff: [
    {
      staff_member_id: "STF-001",
      company_id: "COMP-001",
      full_name: "Nurul Aina Binti Aziz",
      email: "petronasHR@skillbridge.my",
      staff_no: "PET-HR-001",
      job_title: "Head of Campus Recruiting (HR Admin)",
      role: "hr_admin",
      status: "active",
      temp_password: "Petronas@2026!",
      created_at: "2026-12-01T09:15:00Z",
    },
    {
      staff_member_id: "STF-002",
      company_id: "COMP-001",
      full_name: "Hafizuddin Rahman",
      email: "hafiz.rahman@petronas.com.my",
      staff_no: "PET-ENG-204",
      job_title: "Frontend Engineering Lead",
      role: "recruiter",
      status: "active",
      temp_password: null,
      created_at: "2026-12-02T11:00:00Z",
    },
    {
      staff_member_id: "STF-003",
      company_id: "COMP-001",
      full_name: "Siti Khadijah Ismail",
      email: "khadijah.ismail@petronas.com.my",
      staff_no: "PET-DATA-319",
      job_title: "Data Science Recruiter",
      role: "recruiter",
      status: "pending",
      temp_password: null,
      created_at: "2026-12-04T16:45:00Z",
    },
  ],
  opportunities: [
    {
      opportunity_id: "OPP-M01",
      company_id: "COMP-001",
      title: "Frontend Developer Micro-Internship",
      category: "Micro-internship",
      posted_by_name: "Hafizuddin Rahman",
      posted_by_staff_no: "PET-ENG-204",
      location: "Kuala Lumpur",
      arrangement: "Hybrid",
      applicants_count: 14,
      status: "open",
      deadline: "2026-12-28",
      description:
        "Work alongside Petronas Digital's web engineering squad to build interactive analytics widgets using Next.js and Tailwind CSS.",
    },
    {
      opportunity_id: "OPP-M02",
      company_id: "COMP-001",
      title: "Cloud Infrastructure Graduate Role",
      category: "Graduate Role",
      posted_by_name: "Hafizuddin Rahman",
      posted_by_staff_no: "PET-ENG-204",
      location: "Kuala Lumpur",
      arrangement: "On-site",
      applicants_count: 9,
      status: "open",
      deadline: "2027-01-15",
      description:
        "Join the cloud platform team managing Kubernetes clusters, CI/CD pipelines, and automated security audits.",
    },
    {
      opportunity_id: "OPP-M03",
      company_id: "COMP-001",
      title: "UTeM AI & Energy Hackathon 2026",
      category: "Hackathon",
      posted_by_name: "Hafizuddin Rahman",
      posted_by_staff_no: "PET-ENG-204",
      location: "Melaka",
      arrangement: "On-site",
      applicants_count: 27,
      status: "closed",
      deadline: "2026-11-30",
      description:
        "48-hour sustainability and energy-forecasting hackathon hosted in partnership with FTMK UTeM.",
    },
  ],
};

export function loadB2BState(): MockB2BState {
  if (typeof window === "undefined") return INITIAL_B2B_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_B2B_STATE));
      return INITIAL_B2B_STATE;
    }
    return JSON.parse(raw) as MockB2BState;
  } catch {
    return INITIAL_B2B_STATE;
  }
}

export function saveB2BState(state: MockB2BState): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetB2BState(): MockB2BState {
  saveB2BState(INITIAL_B2B_STATE);
  return INITIAL_B2B_STATE;
}

export function submitMockCompany(
  input: Omit<
    MockCompany,
    "company_id" | "status" | "hr_email" | "hr_temp_password" | "created_at"
  >
): MockCompany {
  const state = loadB2BState();
  const nextNum = state.companies.length + 1;
  const created: MockCompany = {
    ...input,
    company_id: `COMP-${String(nextNum).padStart(3, "0")}`,
    status: "pending",
    hr_email: null,
    hr_temp_password: null,
    created_at: new Date().toISOString(),
  };
  saveB2BState({
    ...state,
    companies: [created, ...state.companies],
  });
  return created;
}

export function approveMockCompany(companyId: string): {
  state: MockB2BState;
  company: MockCompany | null;
} {
  const state = loadB2BState();
  const target = state.companies.find((c) => c.company_id === companyId);
  if (!target) return { state, company: null };

  const prefix = toEmailPrefix(target.company_name);
  const hrEmail = `${prefix}HR@skillbridge.my`;
  const tempPassword = toTempPassword(prefix);

  const updatedCompany: MockCompany = {
    ...target,
    status: "approved",
    hr_email: hrEmail,
    hr_temp_password: tempPassword,
  };

  const hasHrStaff = state.staff.some(
    (s) => s.company_id === companyId && s.role === "hr_admin"
  );

  const nextStaff = hasHrStaff
    ? state.staff
    : [
        {
          staff_member_id: `STF-${String(state.staff.length + 1).padStart(3, "0")}`,
          company_id: companyId,
          full_name: target.contact_name,
          email: hrEmail,
          staff_no: `${prefix.slice(0, 3).toUpperCase()}-HR-001`,
          job_title: "Company HR Administrator",
          role: "hr_admin" as StaffRole,
          status: "active" as StaffStatus,
          temp_password: tempPassword,
          created_at: new Date().toISOString(),
        },
        ...state.staff,
      ];

  const nextState: MockB2BState = {
    ...state,
    companies: state.companies.map((c) =>
      c.company_id === companyId ? updatedCompany : c
    ),
    staff: nextStaff,
  };

  saveB2BState(nextState);
  return { state: nextState, company: updatedCompany };
}

export function rejectMockCompany(companyId: string): MockB2BState {
  const state = loadB2BState();
  const nextState: MockB2BState = {
    ...state,
    companies: state.companies.map((c) =>
      c.company_id === companyId ? { ...c, status: "rejected" } : c
    ),
  };
  saveB2BState(nextState);
  return nextState;
}

export function addMockStaff(
  companyId: string,
  input: {
    full_name: string;
    email: string;
    staff_no: string;
    job_title: string;
  }
): { state: MockB2BState; member: MockStaffMember } {
  const state = loadB2BState();
  const tempPassword = `Staff#${Math.floor(1000 + Math.random() * 9000)}`;
  const member: MockStaffMember = {
    staff_member_id: `STF-${String(state.staff.length + 1).padStart(3, "0")}`,
    company_id: companyId,
    full_name: input.full_name.trim(),
    email: input.email.trim().toLowerCase(),
    staff_no: input.staff_no.trim().toUpperCase(),
    job_title: input.job_title.trim() || "Recruiter",
    role: "recruiter",
    status: "active",
    temp_password: tempPassword,
    created_at: new Date().toISOString(),
  };

  const nextState: MockB2BState = {
    ...state,
    staff: [member, ...state.staff],
  };
  saveB2BState(nextState);
  return { state: nextState, member };
}

export function updateMockStaffStatus(
  staffMemberId: string,
  status: StaffStatus
): MockB2BState {
  const state = loadB2BState();
  const nextState: MockB2BState = {
    ...state,
    staff: state.staff.map((s) =>
      s.staff_member_id === staffMemberId ? { ...s, status } : s
    ),
  };
  saveB2BState(nextState);
  return nextState;
}

export function closeMockCompanyOpportunity(opportunityId: string): MockB2BState {
  const state = loadB2BState();
  const nextState: MockB2BState = {
    ...state,
    opportunities: state.opportunities.map((o) =>
      o.opportunity_id === opportunityId ? { ...o, status: "closed" } : o
    ),
  };
  saveB2BState(nextState);
  return nextState;
}

export function updateMockCompanyProfile(
  companyId: string,
  patch: Partial<
    Pick<
      MockCompany,
      "company_name" | "industry" | "website" | "contact_name" | "contact_email" | "contact_phone"
    >
  >
): MockB2BState {
  const state = loadB2BState();
  const nextState: MockB2BState = {
    ...state,
    companies: state.companies.map((c) =>
      c.company_id === companyId ? { ...c, ...patch } : c
    ),
  };
  saveB2BState(nextState);
  return nextState;
}
