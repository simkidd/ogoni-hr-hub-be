import type {
  FundingStatus,
  FundingType,
  JobApplicationStatus,
  JobType,
  OpportunityStatus,
  DocumentType,
  PayPeriod,
} from "../../generated/prisma/client";

// Invented people and organisations. Phone numbers use the unassigned +234000 range and emails use example.com.

export const skillsByOccupation: Record<string, string[]> = {
  Welder: ["Pipe welding", "Fabrication", "Safety"],
  Electrician: ["House wiring", "Solar installation", "Fault finding"],
  Tailor: ["Bridal wear", "Uniforms", "Pattern cutting"],
  Carpenter: ["Roofing", "Furniture", "Doors and frames"],
  Plumber: ["Pipe fitting", "Boreholes", "Bathroom fitting"],
  "Fish farmer": ["Pond management", "Smoking and drying", "Feed mixing"],
  Accountant: ["Bookkeeping", "Tax filing", "Payroll"],
  Nurse: ["Community health", "Midwifery", "First aid"],
  "Software developer": ["Web development", "Databases", "Mobile apps"],
  Teacher: ["Mathematics", "Exam preparation", "Adult literacy"],
  "Civil engineer": ["Site supervision", "Road works", "Drawings"],
};

/** Name, role, occupation. Only artisans and professionals have an occupation on their profile. */
export const roster: [fullName: string, role: string, occupation?: string][] = [
  ["Barile Nwinee", "ARTISAN", "Welder"],
  ["Dumnamene Obari", "ARTISAN", "Electrician"],
  ["Leyira Deebom", "ARTISAN", "Tailor"],
  ["Kabari Nwibe", "ARTISAN", "Carpenter"],
  ["Mene Kpakol", "ARTISAN", "Plumber"],
  ["Nubari Gbarabe", "ARTISAN", "Fish farmer"],
  ["Zorbari Tornwe", "ARTISAN", "Welder"],
  ["Barisi Deekae", "ARTISAN", "Electrician"],
  ["Lebari Nkpee", "ARTISAN", "Tailor"],
  ["Sorbari Menegbo", "ARTISAN", "Carpenter"],
  ["Kpobari Naabie", "ARTISAN", "Plumber"],
  ["Deesor Bariyaa", "ARTISAN", "Welder"],
  ["Ledee Kpugita", "PROFESSIONAL", "Accountant"],
  ["Monbari Letam", "PROFESSIONAL", "Nurse"],
  ["Tombari Gbenekiri", "PROFESSIONAL", "Software developer"],
  ["Aabari Nule", "PROFESSIONAL", "Teacher"],
  ["Baridi Kinanee", "PROFESSIONAL", "Civil engineer"],
  ["Nuka Barikor", "PROFESSIONAL", "Accountant"],
  ["Gbarazia Popnen", "PROFESSIONAL", "Nurse"],
  ["Saturday Lemue", "PROFESSIONAL", "Software developer"],
  ["Waamene Dugbor", "PROFESSIONAL", "Teacher"],
  ["Peace Koate", "PROFESSIONAL", "Civil engineer"],
  ["Sira Lekia", "ENTREPRENEUR"],
  ["Blessing Vikue", "ENTREPRENEUR"],
  ["Nenubari Zabbey", "ENTREPRENEUR"],
  ["Friday Badom", "ENTREPRENEUR"],
  ["Gift Loolo", "ENTREPRENEUR"],
  ["Bariledum Aanee", "ENTREPRENEUR"],
  ["Mercy Ndorbu", "ENTREPRENEUR"],
  ["Letombari Sunny", "ENTREPRENEUR"],
  ["Comfort Bagia", "EMPLOYER"],
  ["Emmanuel Tanee", "EMPLOYER"],
  ["Joy Igbara", "EMPLOYER"],
  ["Daniel Faah", "EMPLOYER"],
  ["Dorathy Mbari", "DIASPORA"],
  ["Victor Nwikpo", "DIASPORA"],
  ["Tanee Bari", "REGISTRATION_OFFICER"],
  ["Grace Nadum", "REGISTRATION_OFFICER"],
  ["Samuel Kote", "VERIFICATION_OFFICER"],
  ["Ruth Beete", "FUNDING_REVIEWER"],
  ["Naomi Teela", "ADMIN"],
];

/** One for each entrepreneur, in order. */
export const businesses: {
  name: string;
  category: string;
  description: string;
  products: string[];
  yearsOperating: number;
  employeeCount: number;
}[] = [
  {
    name: "Sira Foods",
    category: "Food processing",
    description: "Cassava flour and garri, milled and packed by hand.",
    products: ["Cassava flour", "Garri", "Milling service"],
    yearsOperating: 3,
    employeeCount: 6,
  },
  {
    name: "Vikue Stitches",
    category: "Fashion",
    description: "Bridal wear and school uniforms made to measure.",
    products: ["Bridal wear", "School uniforms", "Alterations"],
    yearsOperating: 5,
    employeeCount: 4,
  },
  {
    name: "Zabbey Stores",
    category: "Retail",
    description: "Household goods and provisions for local families.",
    products: ["Provisions", "Household goods", "Bulk orders"],
    yearsOperating: 8,
    employeeCount: 3,
  },
  {
    name: "Badom Fisheries",
    category: "Agriculture",
    description: "Fresh and smoked catfish from four ponds.",
    products: ["Fresh catfish", "Smoked catfish", "Fingerlings"],
    yearsOperating: 4,
    employeeCount: 7,
  },
  {
    name: "Loolo Oils",
    category: "Food processing",
    description: "Red palm oil pressed and bottled by hand.",
    products: ["Palm oil", "Palm kernel oil", "Bottling"],
    yearsOperating: 2,
    employeeCount: 5,
  },
  {
    name: "Aanee Solar",
    category: "Energy",
    description: "Solar panels and inverters for homes and shops.",
    products: ["Solar installation", "Inverters", "Repairs"],
    yearsOperating: 3,
    employeeCount: 8,
  },
  {
    name: "Ndorbu Wholesale",
    category: "Retail",
    description: "Rice, beans and grains by the bag.",
    products: ["Rice", "Beans", "Delivery"],
    yearsOperating: 11,
    employeeCount: 9,
  },
  {
    name: "Sunny Woodworks",
    category: "Manufacturing",
    description: "Doors, kitchens and school furniture.",
    products: ["Doors", "Kitchen units", "School desks"],
    yearsOperating: 6,
    employeeCount: 12,
  },
];

/** One for each employer account, in order. */
export const employers = [
  { name: "Tamba Works", industry: "Construction", location: "Onne" },
  {
    name: "Delta Bridge Logistics",
    industry: "Logistics",
    location: "Port Harcourt",
  },
  { name: "Greenline Clinics", industry: "Healthcare", location: "Bori" },
  { name: "Riverside Schools", industry: "Education", location: "Eleme" },
];

export const jobs: {
  employer: number;
  title: string;
  category: string;
  type: JobType;
  payMin: number;
  payMax: number;
  payPeriod: PayPeriod;
  skills: string[];
  description: string;
  openings: number;
}[] = [
  {
    employer: 0,
    title: "Pipe welder",
    category: "Skilled trades",
    type: "CONTRACT",
    payMin: 25_000,
    payMax: 35_000,
    payPeriod: "DAY",
    skills: ["Pipe welding", "Safety"],
    description: "Weld and inspect pipe joints on a six-week project.",
    openings: 4,
  },
  {
    employer: 0,
    title: "Site electrician",
    category: "Skilled trades",
    type: "FULL_TIME",
    payMin: 180_000,
    payMax: 240_000,
    payPeriod: "MONTH",
    skills: ["House wiring", "Fault finding"],
    description: "Wire new buildings and keep site power running.",
    openings: 2,
  },
  {
    employer: 0,
    title: "Assistant civil engineer",
    category: "Skilled trades",
    type: "FULL_TIME",
    payMin: 280_000,
    payMax: 350_000,
    payPeriod: "MONTH",
    skills: ["Site supervision", "Drawings"],
    description: "Support the site engineer on road and drainage works.",
    openings: 1,
  },
  {
    employer: 0,
    title: "Carpentry apprentice",
    category: "Skilled trades",
    type: "APPRENTICESHIP",
    payMin: 45_000,
    payMax: 60_000,
    payPeriod: "MONTH",
    skills: ["Roofing"],
    description: "Learn roofing and formwork alongside a senior carpenter.",
    openings: 3,
  },
  {
    employer: 1,
    title: "Accounts officer",
    category: "Administration",
    type: "FULL_TIME",
    payMin: 170_000,
    payMax: 220_000,
    payPeriod: "MONTH",
    skills: ["Bookkeeping", "Payroll"],
    description: "Keep daily books and run the monthly payroll.",
    openings: 1,
  },
  {
    employer: 1,
    title: "Web developer",
    category: "Technology",
    type: "CONTRACT",
    payMin: 600_000,
    payMax: 900_000,
    payPeriod: "PROJECT",
    skills: ["Web development", "Databases"],
    description: "Build a parcel tracking page for customers.",
    openings: 1,
  },
  {
    employer: 1,
    title: "Stock clerk",
    category: "Administration",
    type: "PART_TIME",
    payMin: 6_000,
    payMax: 8_000,
    payPeriod: "DAY",
    skills: ["Stock control"],
    description: "Count and record goods three days a week.",
    openings: 2,
  },
  {
    employer: 2,
    title: "Community nurse",
    category: "Health",
    type: "FULL_TIME",
    payMin: 200_000,
    payMax: 260_000,
    payPeriod: "MONTH",
    skills: ["Community health", "First aid"],
    description: "Run weekly outreach visits in Khana and Gokana.",
    openings: 2,
  },
  {
    employer: 2,
    title: "Weekend midwife",
    category: "Health",
    type: "PART_TIME",
    payMin: 120_000,
    payMax: 150_000,
    payPeriod: "MONTH",
    skills: ["Midwifery"],
    description: "Cover weekend shifts at the Bori clinic.",
    openings: 2,
  },
  {
    employer: 3,
    title: "Mathematics teacher",
    category: "Education",
    type: "FULL_TIME",
    payMin: 130_000,
    payMax: 170_000,
    payPeriod: "MONTH",
    skills: ["Mathematics", "Exam preparation"],
    description: "Teach senior classes and lead exam revision.",
    openings: 1,
  },
  {
    employer: 3,
    title: "Uniform tailor",
    category: "Skilled trades",
    type: "CONTRACT",
    payMin: 300_000,
    payMax: 400_000,
    payPeriod: "PROJECT",
    skills: ["Uniforms", "Pattern cutting"],
    description: "Sew 200 uniforms before the new term.",
    openings: 2,
  },
];
export const jobOutcomes: JobApplicationStatus[] = [
  "SUBMITTED",
  "SHORTLISTED",
  "INTERVIEW",
  "REJECTED",
  "HIRED",
];

const papers: DocumentType[] = [
  "NATIONAL_ID",
  "PROOF_OF_BUSINESS",
  "BUSINESS_PROPOSAL",
];
/** `closesIn` is days from now. Null means open all year. */
export const programmes: {
  name: string;
  sponsor: string;
  type: FundingType;
  maxAmount: number;
  supports: string;
  eligibility: string;
  requiredDocuments: DocumentType[];
  status: OpportunityStatus;
  closesIn: number | null;
}[] = [
  {
    name: "Agro-processing Support",
    sponsor: "Farm Fund",
    type: "GRANT",
    maxAmount: 750_000,
    supports:
      "Equipment, storage, processing and packaging for food and farm businesses.",
    eligibility: "Food and farm businesses trading for at least one year.",
    requiredDocuments: [...papers, "EQUIPMENT_QUOTE"],
    status: "OPEN",
    closesIn: 32,
  },
  {
    name: "Women in Enterprise Fund",
    sponsor: "Community Partner",
    type: "GRANT",
    maxAmount: 500_000,
    supports: "Equipment, stock and training for businesses led by women.",
    eligibility:
      "Women-led businesses in Khana, Gokana, Tai or Eleme, trading for at least one year.",
    requiredDocuments: papers,
    status: "OPEN",
    closesIn: 60,
  },
  {
    name: "Youth Startup Grant",
    sponsor: "Youth Trust",
    type: "GRANT",
    maxAmount: 300_000,
    supports:
      "First tools, registration costs and working capital for new businesses.",
    eligibility:
      "Founders aged 18 to 35 with a business under three years old.",
    requiredDocuments: papers,
    status: "OPEN",
    closesIn: 47,
  },
  {
    name: "Trader Loan",
    sponsor: "Co-op Bank",
    type: "LOAN",
    maxAmount: 200_000,
    supports: "Short-term stock purchases, repaid over six months.",
    eligibility: "Traders with six months of sales records.",
    requiredDocuments: ["NATIONAL_ID", "SALES_RECORDS"],
    status: "PAUSED",
    closesIn: null,
  },
  {
    name: "Tools and Equipment Loan",
    sponsor: "Co-op Bank",
    type: "LOAN",
    maxAmount: 1_000_000,
    supports: "Machinery, tools and delivery vehicles, repaid over two years.",
    eligibility: "Verified businesses with at least three employees.",
    requiredDocuments: [...papers, "EQUIPMENT_QUOTE"],
    status: "OPEN",
    closesIn: null,
  },
  {
    name: "Clean Energy Grant",
    sponsor: "Green Partner",
    type: "GRANT",
    maxAmount: 900_000,
    supports: "Solar panels, inverters and installation training.",
    eligibility: "Businesses that install or use solar power.",
    requiredDocuments: papers,
    status: "CLOSED",
    closesIn: -20,
  },
];

export const fundingApplications: {
  business: number;
  programme: number;
  amount: number;
  purpose: string;
  status: FundingStatus;
}[] = [
  {
    business: 0,
    programme: 0,
    amount: 750_000,
    purpose: "Mechanical dryer and packaging",
    status: "UNDER_REVIEW",
  },
  {
    business: 1,
    programme: 1,
    amount: 450_000,
    purpose: "Two industrial sewing machines",
    status: "SHORTLISTED",
  },
  {
    business: 2,
    programme: 3,
    amount: 200_000,
    purpose: "Stock for the new year",
    status: "SUBMITTED",
  },
  {
    business: 3,
    programme: 0,
    amount: 600_000,
    purpose: "A fifth pond and a smoking kiln",
    status: "APPROVED",
  },
  {
    business: 4,
    programme: 1,
    amount: 500_000,
    purpose: "Bottling equipment",
    status: "UNDER_REVIEW",
  },
  {
    business: 5,
    programme: 5,
    amount: 900_000,
    purpose: "Demonstration solar kits",
    status: "REJECTED",
  },
  {
    business: 6,
    programme: 4,
    amount: 800_000,
    purpose: "Delivery tricycle",
    status: "SUBMITTED",
  },
  {
    business: 7,
    programme: 4,
    amount: 1_000_000,
    purpose: "Planer and table saw",
    status: "DRAFT",
  },
  {
    business: 0,
    programme: 4,
    amount: 650_000,
    purpose: "Second milling machine",
    status: "DRAFT",
  },
  {
    business: 4,
    programme: 2,
    amount: 300_000,
    purpose: "Labels and food safety registration",
    status: "APPROVED",
  },
];
export const fundingSteps: Record<FundingStatus, FundingStatus[]> = {
  DRAFT: ["DRAFT"],
  SUBMITTED: ["DRAFT", "SUBMITTED"],
  UNDER_REVIEW: ["DRAFT", "SUBMITTED", "UNDER_REVIEW"],
  SHORTLISTED: ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "SHORTLISTED"],
  APPROVED: ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "APPROVED"],
  REJECTED: ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "REJECTED"],
};

export const centres = [
  {
    name: "Bori Centre",
    community: "Bori",
    officer: "Tanee Bari",
    status: "OPEN",
  },
  {
    name: "Kpor Centre",
    community: "Kpor",
    officer: "Grace Nadum",
    status: "OPEN",
  },
  {
    name: "Saakpenwa Centre",
    community: "Saakpenwa",
    officer: "Tanee Bari",
    status: "OPEN",
  },
  {
    name: "Ogale Centre",
    community: "Ogale",
    officer: "Grace Nadum",
    status: "CLOSED",
  },
] as const;

export const trainings = [
  {
    title: "Bookkeeping for small businesses",
    provider: "Youth Trust",
    description:
      "Record sales, costs and stock, and read a simple profit statement.",
    location: "Bori",
    places: 30,
    startsIn: 21,
  },
  {
    title: "Food safety and packaging",
    provider: "Farm Fund",
    description: "Safe handling, labels and registration for food producers.",
    location: "Kpor",
    places: 25,
    startsIn: 35,
  },
  {
    title: "Solar installation basics",
    provider: "Green Partner",
    description: "Size, mount and connect a small solar system safely.",
    location: "Saakpenwa",
    places: 20,
    startsIn: 50,
  },
];

export const scholarships = [
  {
    name: "Technical College Scholarship",
    sponsor: "Community Partner",
    description: "Fees and tools for one year of technical college.",
    eligibility: "Ogoni students with an admission letter.",
    amount: 250_000,
  },
  {
    name: "Nursing Studies Award",
    sponsor: "Greenline Clinics",
    description: "Support for second-year nursing students.",
    eligibility: "Nursing students from Khana, Gokana, Tai or Eleme.",
    amount: 400_000,
  },
];
