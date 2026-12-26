/**
 * Dua belas academy RTI Institute. Kode, nama, dan syarat trainer mengikuti katalog rtiinstitute.id;
 * kode inilah yang dikirim ke data trainer di situs utama.
 */
export interface Academy {
  code: string;
  short: string;
  full: string;
  requirement: string;
  /** Pengalaman minimal dalam tahun, bila syaratnya menyebut angka. */
  minYears?: number;
  /** Sertifikat yang disebut di syarat, untuk petunjuk di langkah Dokumen. */
  certificates?: string;
  topics: string[];
}

export const ACADEMIES: Academy[] = [
  {
    code: "SBG", short: "Sales & Growth", full: "Banking Sales & Business Growth", minYears: 15,
    requirement: "Praktisi perbankan minimal 15 tahun di bidang funding, kredit, atau transaction banking. Pernah memimpin unit bisnis atau cabang, dan berpengalaman mengajar program sertifikasi perbankan.",
    topics: ["CASA Growth Strategy", "Relationship Management", "Negotiation for Banking Sales", "Fundamental Credit Analysis", "Financial Statement Analysis"],
  },
  {
    code: "OPX", short: "Operations", full: "Banking Operations & Operational Excellence", minYears: 15, certificates: "Lean/Six Sigma",
    requirement: "Praktisi operasional perbankan minimal 15 tahun, misalnya kepala operasional atau QA. Bersertifikat Lean/Six Sigma untuk program peningkatan proses.",
    topics: ["Branch Operations Excellence", "Credit Administration", "Loan Documentation", "Payment Operations", "Lean Banking"],
  },
  {
    code: "TFB", short: "Treasury & Finance", full: "Treasury, Finance & Balance Sheet Management", minYears: 15, certificates: "treasury, manajemen risiko, atau CA/CPA",
    requirement: "Praktisi treasury, ALM, atau keuangan minimal 15 tahun. Pernah menjadi anggota ALCO atau kepala divisi, dengan sertifikat treasury, manajemen risiko, atau CA/CPA untuk program akuntansi.",
    topics: ["Asset Liability Management", "ALCO Management", "IRRBB Management", "Liquidity Coverage Ratio", "Funds Transfer Pricing"],
  },
  {
    code: "CSD", short: "Strategy & BizDev", full: "Corporate Strategy & Business Development", minYears: 15,
    requirement: "Konsultan strategi dan praktisi perencanaan perbankan minimal 15 tahun. Pernah menyusun RBB atau corporate plan bank, atau memimpin program transformasi.",
    topics: ["Penyusunan Rencana Bisnis Bank", "Balanced Scorecard", "KPI Development", "Business Feasibility Study", "Market Intelligence"],
  },
  {
    code: "GRC", short: "GRC", full: "Governance, Risk & Compliance", minYears: 15, certificates: "manajemen risiko, kepatuhan, CFE, atau CRMP",
    requirement: "Praktisi manajemen risiko, kepatuhan, atau anti-fraud minimal 15 tahun. Bersertifikat manajemen risiko, kepatuhan, CFE, atau CRMP.",
    topics: ["Operational Risk Management", "Risk Control Self-Assessment", "Key Risk Indicator", "Credit Risk Management", "Compliance Risk Management"],
  },
  {
    code: "IAC", short: "Internal Audit", full: "Internal Audit & Internal Control", minYears: 15, certificates: "QIA, CIA, CISA, CRMA, atau CFE",
    requirement: "Praktisi audit intern bank minimal 15 tahun, misalnya kepala SKAI atau auditor senior. Bersertifikat QIA, CIA, CISA, CRMA, atau CFE.",
    topics: ["Risk-Based Internal Audit", "Credit Audit", "Treasury Audit", "Fraud Investigation Audit", "Audit Data Analytics"],
  },
  {
    code: "DTC", short: "Digital & Cyber", full: "Digital Banking, Technology & Cybersecurity", minYears: 12, certificates: "CISSP, CISM, CISA, ISO 27001 LA, PMP, atau cloud/data",
    requirement: "Praktisi teknologi perbankan dan keamanan siber minimal 12 tahun, atau praktisi AI yang pernah menerapkannya di lembaga keuangan. Bersertifikat CISSP, CISM, CISA, ISO 27001 LA, PMP, atau sertifikasi cloud/data.",
    topics: ["Digital Banking Strategy", "Data Analytics for Banking", "Generative AI for Banking", "Cybersecurity Awareness", "Data Governance"],
  },
  {
    code: "CXS", short: "CX & Service", full: "Customer Experience & Service Excellence", minYears: 12,
    requirement: "Praktisi layanan dan customer experience minimal 12 tahun di perbankan atau hospitality. Berpengalaman membangun standar layanan dan program mystery shopping.",
    topics: ["Banking Service Excellence", "Customer Journey Mapping", "Complaint Handling", "Service Recovery", "Teller Excellence"],
  },
  {
    code: "LHP", short: "Leadership & HC", full: "Leadership, Human Capital & Professional Development", minYears: 15, certificates: "coach ICF atau BNSP",
    requirement: "Praktisi human capital dan coach bersertifikat (ICF/BNSP) dengan pengalaman 15 tahun di perbankan. Berpengalaman memimpin unit bisnis untuk program kepemimpinan.",
    topics: ["Situational Leadership", "First-Time Manager", "Presentation Skills", "Problem Solving", "Emotional Intelligence"],
  },
  {
    code: "SBC", short: "Sustainable & CRMS", full: "Sustainable Banking & Climate Risk", certificates: "ESG, SCR, GARP, atau setara",
    requirement: "Praktisi keuangan berkelanjutan dan risiko iklim di perbankan. Berpengalaman menerapkan CRMS, PCAF, atau pelaporan keberlanjutan, dengan sertifikat ESG, SCR, GARP, atau setara.",
    topics: ["ESG for Banking", "Climate Stress Testing", "Green Financing", "Financed Emissions & PCAF", "Sustainability Reporting"],
  },
  {
    code: "RDG", short: "Regional & Gov", full: "Regional Development & Government Banking",
    requirement: "Praktisi BPD, keuangan daerah, dan pembangunan ekonomi regional. Berpengalaman di layanan pemda, program UMKM, atau pembiayaan sektor pertanian dan industri.",
    topics: ["Regional Cash Management", "UMKM Financing", "Agricultural Financing", "Pengembangan Bisnis BUMD", "Financial Inclusion"],
  },
  {
    code: "ISB", short: "Islamic Banking", full: "Islamic Banking & Sharia Business", minYears: 12, certificates: "syariah (DSN-MUI/LSP) atau akuntansi syariah",
    requirement: "Praktisi perbankan syariah minimal 12 tahun. Berlatar fikih muamalah dengan sertifikasi syariah (DSN-MUI/LSP) atau akuntansi syariah.",
    topics: ["Akad & Pembiayaan Syariah", "Sharia Compliance", "Sharia Risk Management", "Sharia Audit", "Islamic Treasury"],
  },
];

export const academyByCode = (code: string) => ACADEMIES.find((academy) => academy.code === code);
