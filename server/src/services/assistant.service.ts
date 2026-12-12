import { BedModel } from '../models/Bed.model';
import { DepartmentModel } from '../models/Department.model';
import { DoctorModel } from '../models/Doctor.model';
import { LaboratoryTestModel } from '../models/LaboratoryTest.model';
import { MedicineModel } from '../models/Medicine.model';
import { WardModel } from '../models/Ward.model';

export interface AssistantReply {
  reply: string;
  suggestions: string[];
  actions?: Array<{ label: string; to: string }>;
}

function formatLkr(amount: number): string {
  return `LKR ${amount.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function matchesAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

function hasWholeWord(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

const SPECIALTY_ALIASES: Array<{ keywords: string[]; deptCodes: string[]; label: string }> = [
  { keywords: ['cardio', 'heart', 'chest', 'ecg', 'bp', 'pressure', 'hadawatha'], deptCodes: ['CARD'], label: 'Cardiology' },
  { keywords: ['pediat', 'child', 'baby', 'kid', 'lamai', 'baba', 'neonat'], deptCodes: ['PEDI'], label: 'Pediatrics & Neonatology' },
  { keywords: ['gynec', 'obstet', 'vog', 'matern', 'pregnan', 'women'], deptCodes: ['OBGY'], label: 'Obstetrics & Gynecology' },
  { keywords: ['ortho', 'bone', 'joint', 'knee', 'spine', 'fracture', 'back pain'], deptCodes: ['ORTH'], label: 'Orthopedic Surgery' },
  { keywords: ['neuro', 'brain', 'stroke', 'headache', 'migraine', 'seizure', 'epilepsy'], deptCodes: ['NEUR'], label: 'Neurology' },
  { keywords: ['derm', 'skin', 'rash', 'acne', 'eczema', 'hair'], deptCodes: ['DERM'], label: 'Dermatology' },
  { keywords: ['ent', 'ear', 'nose', 'throat', 'sinus', 'tonsil', 'vertigo'], deptCodes: ['ENT'], label: 'ENT & Head-Neck Surgery' },
  { keywords: ['general', 'physician', 'fever', 'cough', 'cold', 'diabetes', 'asthma', 'una', 'kassa'], deptCodes: ['GMED'], label: 'General Medicine' },
  { keywords: ['radiol', 'scan', 'xray', 'x-ray', 'mri', 'ct', 'patholog'], deptCodes: ['DIAG'], label: 'Clinical Diagnostics & Lab' },
  { keywords: ['emergen', 'trauma', 'accident', 'urgent', '24/7'], deptCodes: ['EMER'], label: 'Emergency & Trauma Care' }
];

/**
 * 100% Free, Zero-PHI Live MongoDB Hospital Support Knowledge Agent.
 * Answers visitor & patient questions in English or Singlish using live
 * hospital catalog data (Doctors, Departments, Lab Tests, Pharmacy, Wards/Beds,
 * Call Center, Appointment Steps, Billing & Payment Workflows).
 */
export async function answerHospitalQuestion(rawMessage: string): Promise<AssistantReply> {
  const message = rawMessage.trim();
  const q = message.toLowerCase();

  // Load lightweight, strictly non-PHI live catalog snapshots from MongoDB Atlas
  const [departments, doctors, labTests, medicines, wards, bedAgg] = await Promise.all([
    DepartmentModel.find({ isActive: true }).sort({ name: 1 }).lean(),
    DoctorModel.find({ isActive: true })
      .populate('userId', 'firstName lastName')
      .populate('departmentId', 'name code location')
      .sort({ experienceYears: -1 })
      .lean(),
    LaboratoryTestModel.find({ isActive: true }).sort({ name: 1 }).lean(),
    MedicineModel.find({ isActive: true })
      .populate('categoryId', 'name')
      .sort({ name: 1 })
      .lean(),
    WardModel.find({ isActive: true }).sort({ dailyRate: 1 }).lean(),
    BedModel.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: { wardId: '$wardId', status: '$status' },
          count: { $sum: 1 }
        }
      }
    ])
  ]);

  const bedStats = new Map<string, { total: number; available: number }>();
  for (const row of bedAgg) {
    const wid = String(row._id.wardId);
    const cur = bedStats.get(wid) || { total: 0, available: 0 };
    cur.total += row.count as number;
    if (row._id.status === 'Available') cur.available += row.count as number;
    bedStats.set(wid, cur);
  }

  const formattedDoctors = doctors.map((d) => {
    const u = d.userId as unknown as { firstName?: string; lastName?: string } | null;
    const dept = d.departmentId as unknown as { name?: string; code?: string; location?: string } | null;
    return {
      fullName: `Dr. ${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim(),
      firstName: (u?.firstName ?? '').toLowerCase(),
      lastName: (u?.lastName ?? '').toLowerCase(),
      specialization: d.specialization,
      department: dept?.name ?? 'General Medicine',
      deptCode: dept?.code ?? '',
      location: dept?.location ?? '',
      fee: d.consultationFee,
      experienceYears: d.experienceYears,
      qualifications: (d.qualifications || []).join(', '),
      licenseNumber: d.licenseNumber
    };
  });

  // 1. Check direct match against a specific Doctor name first (whole-word match!)
  const matchedDoctorsByName = formattedDoctors.filter(
    (d) =>
      (d.firstName.length >= 3 && hasWholeWord(q, d.firstName)) ||
      (d.lastName.length >= 4 && hasWholeWord(q, d.lastName))
  );
  if (matchedDoctorsByName.length > 0 && !matchesAny(q, ['book', 'step', 'how to'])) {
    const lines = matchedDoctorsByName.slice(0, 5).map(
      (d) =>
        `• **${d.fullName}** (${d.department})\n  ${d.specialization} | ${d.qualifications}\n  Fee: **${formatLkr(d.fee)}** • Experience: ${d.experienceYears} yrs • SLMC: ${d.licenseNumber}\n  Clinic Hours: Mon–Fri 08:30–17:00, Sat 09:00–13:30`
    );
    return {
      reply: `Here are the live specialist details from MetroCare Hospital:\n\n${lines.join('\n\n')}\n\nYou can book an available time slot with this doctor directly from your Patient Portal.`,
      suggestions: ['How to book an appointment?', 'Show all departments', 'Lab test prices'],
      actions: [
        { label: 'Login & Book Now', to: '/login' },
        { label: 'Create Patient Account', to: '/register' }
      ]
    };
  }

  // 2. Check direct match against a specific Medicine name (whole-word match!)
  const matchedMeds = medicines.filter((m) => {
    const n = m.name.toLowerCase().split(' ')[0];
    const g = m.genericName.toLowerCase().split(' ')[0];
    return (n.length >= 4 && hasWholeWord(q, n)) || (g.length >= 4 && hasWholeWord(q, g));
  });
  if (matchedMeds.length > 0) {
    const lines = matchedMeds.slice(0, 6).map((m) => {
      const status =
        m.stockQuantity <= 0
          ? 'Out of Stock'
          : m.stockQuantity <= m.reorderLevel
            ? 'Low Stock'
            : 'In Stock';
      return `• **${m.name}** (${m.genericName} ${m.strength}, ${m.dosageForm})\n  Price: **${formatLkr(m.unitPrice)}** per unit • Status: **${status}**`;
    });
    return {
      reply: `Live MetroCare Pharmacy lookup:\n\n${lines.join('\n\n')}\n\nPharmacy Hours: **Daily 6:00 AM – 10:00 PM**. Prescription medicines are dispensed after doctor consultation.`,
      suggestions: ['All pharmacy medicines', 'How to book an appointment?', 'Call center details']
    };
  }

  // 3. Check direct match against a specific Lab Test name/code (whole-word match!)
  const matchedLabs = labTests.filter((t) => {
    const code = t.testCode.toLowerCase();
    const name = t.name.toLowerCase();
    return (
      hasWholeWord(q, code) ||
      name
        .split(/[\s()-]+/)
        .filter((w) => w.length >= 4 && !['blood', 'test', 'full', 'count', 'profile', 'report', 'rapid'].includes(w))
        .some((w) => hasWholeWord(q, w))
    );
  });
  if (matchedLabs.length > 0 && !matchesAny(q, ['all lab', 'lab list', 'laboratory details'])) {
    const lines = matchedLabs.slice(0, 6).map(
      (t) =>
        `• **${t.name}** (\`${t.testCode}\`)\n  Price: **${formatLkr(t.price)}** • Specimen: ${t.specimenType} • Report Time: ~${t.turnaroundHours} hrs`
    );
    return {
      reply: `Live MetroCare Clinical Laboratory pricing:\n\n${lines.join('\n\n')}\n\nLab Hours: **Daily 6:00 AM – 10:00 PM** (Tower B, Ground Floor). Verified reports appear automatically in your Patient Portal.`,
      suggestions: ['All lab test prices', 'Call center details', 'How to pay bills?']
    };
  }

  // 4. Greetings
  if (
    matchesAny(q, ['^hi$', 'hello', 'hey', 'ayubowan', 'good morning', 'good afternoon', 'good evening', 'help me']) ||
    q === 'hi' ||
    q === 'hello' ||
    q === 'menu'
  ) {
    return {
      reply: `👋 Ayubowan! Welcome to **MetroCare Hospital Colombo** Support.\n\nI have live access to our hospital system and can help you with:\n• **Appointment Booking Steps** & Patient Sign Up\n• **All ${formattedDoctors.length} Specialist Doctors** (names, fees in LKR, schedules)\n• **${departments.length} Clinical Departments** & floor locations\n• **${labTests.length} Laboratory Tests** & LKR prices\n• **Pharmacy & ${medicines.length} Medicines** (availability & LKR prices)\n• **Wards, ICU & Live Bed Availability**\n• **Billing, Online Payment & Call Center Info**\n\nAsk me anything in English or Singlish!`,
      suggestions: [
        'How to book an appointment?',
        'All specialist doctors',
        'Call center & emergency',
        'Lab test prices',
        'Pharmacy details',
        'Ward & ICU rates'
      ]
    };
  }

  // 5. Call Center, Emergency, Contact, Address & Opening Hours
  if (
    matchesAny(q, [
      'call',
      'center',
      'centre',
      'phone',
      'contact',
      'hotline',
      'number',
      'emergency',
      'ambulance',
      'address',
      'location',
      'where',
      'email',
      'hours',
      'open',
      'close',
      'time',
      'koheda',
      'welawa'
    ])
  ) {
    return {
      reply: `📞 **MetroCare Hospital Colombo — Call Center & Emergency Details**\n\n• **24/7 Emergency & Call Center Hotline:** +94 11 269 1111\n• **Email Support:** care@metrocare.lk\n• **Address:** No. 250, Ward Place, Colombo 07, Sri Lanka\n\n🕒 **Operating Hours:**\n• **Accident & Emergency / ICU / Admissions:** Open 24 Hours / 7 Days\n• **Outpatient Specialist Clinics:** Mon–Fri 8:30 AM – 5:00 PM • Sat 9:00 AM – 1:30 PM\n• **Laboratory & Pharmacy:** Daily 6:00 AM – 10:00 PM`,
      suggestions: ['How to book an appointment?', 'All specialist doctors', 'Ward & ICU rates'],
      actions: [{ label: 'Book Appointment / Login', to: '/login' }]
    };
  }

  // 6. Appointment Booking & Patient Registration Steps
  if (
    matchesAny(q, [
      'appointment',
      'book',
      'channel',
      'register',
      'sign up',
      'signup',
      'create account',
      'patient account',
      'kohomada',
      'how to'
    ]) &&
    !matchesAny(q, ['pay', 'bill', 'invoice'])
  ) {
    return {
      reply: `📅 **How to Book a Doctor Appointment (Step-by-Step)**\n\n1. **Create Your Patient Account:** Click **Create Patient Account** (\`/register\`), choose your own username & password (min 8 characters), and fill in your personal details. You immediately receive a unique **PAT-2026-XXXXXX** Patient ID.\n2. **Open Appointments:** From your Patient Dashboard, click **Book Appointment**.\n3. **Select Department & Doctor:** Filter by any of our **${departments.length} departments** and pick from **${formattedDoctors.length} specialists**.\n4. **Pick Date & Open Slot:** Choose a Mon–Sat date and select an available green time slot.\n5. **Confirm & Print Slip:** Enter your reason for visit and click **Confirm Booking** — you immediately receive your **Confirmed** \`APT-*\` slip!\n\nWhen you arrive at the hospital, Reception checks you in (\`OPD-*\` queue) for your consultation.`,
      suggestions: ['All specialist doctors', 'How to pay bills?', 'Call center details'],
      actions: [
        { label: 'Create Patient Account', to: '/register' },
        { label: 'Login to Book', to: '/login' }
      ]
    };
  }

  // 7. Billing, Invoices & Online Payment Steps
  if (matchesAny(q, ['bill', 'invoice', 'pay', 'payment', 'card', 'bank', 'receipt', 'gewanne', 'verify'])) {
    return {
      reply: `💳 **Billing & Online Payment Process (LKR)**\n\n1. **Automatic Server-Priced Bill:** After your consultation, lab tests, and pharmacy dispensing, our Accounts Desk generates one combined LKR invoice (\`INV-*\`).\n2. **Pay Online from Your Patient Dashboard:** Log into your Patient Portal → under **Recent Invoices & Bills** (or **Billing & Payments**), click **Pay Now**.\n3. **Submit Payment Reference:** Choose **Card** or **Bank Transfer**, enter full or partial amount + transaction/bank slip reference, and submit.\n4. **Accountant Verification & Receipt:** Our Accountant verifies your reference and approves it — your invoice immediately becomes **Paid**, your official receipt (\`RCP-*\`) is ready to print, and your visit is marked **Completed**.\n\n*Walk-in patients may also pay by Cash, Card, or Bank Transfer directly at the Hospital Cashier Desk.*`,
      suggestions: ['Doctor consultation fees', 'Lab test prices', 'Call center details'],
      actions: [{ label: 'Login to Pay Bill', to: '/login' }]
    };
  }

  // 8. Specialty-Specific Doctor Search
  const matchedSpecialty = SPECIALTY_ALIASES.find((sp) => matchesAny(q, sp.keywords));
  if (matchedSpecialty && !matchesAny(q, ['all doctor', 'doctor list', 'ward', 'bed'])) {
    const specDocs = formattedDoctors.filter((d) => matchedSpecialty.deptCodes.includes(d.deptCode));
    if (specDocs.length > 0) {
      const lines = specDocs.map(
        (d) =>
          `• **${d.fullName}** — ${d.specialization}\n  Qualifications: ${d.qualifications}\n  Fee: **${formatLkr(d.fee)}** • Experience: ${d.experienceYears} yrs`
      );
      return {
        reply: `🩺 **${matchedSpecialty.label} Specialists (${specDocs.length} Available)**\n\n${lines.join('\n\n')}\n\nClinic Hours: Mon–Fri 08:30–17:00, Sat 09:00–13:30.`,
        suggestions: ['How to book an appointment?', 'All specialist doctors', 'Lab test prices'],
        actions: [{ label: 'Book Appointment', to: '/login' }]
      };
    }
  }

  // 9. All Doctors / Doctor Details / Consultation Fees
  if (matchesAny(q, ['doctor', 'specialist', 'consultant', 'dr ', 'fee', 'channeling'])) {
    const lines = formattedDoctors.map(
      (d) => `• **${d.fullName}** (${d.department}) — **${formatLkr(d.fee)}**`
    );
    return {
      reply: `🩺 **All ${formattedDoctors.length} Registered Specialist Doctors (Live Directory)**\n\n${lines.join('\n')}\n\n💡 *Tip: Ask me any doctor's name (e.g. "Dr. Chathura") or specialty (e.g. "Cardiology" or "Pediatrics") for full qualifications and clinic hours.*`,
      suggestions: ['Cardiology doctors', 'Pediatrics doctors', 'How to book an appointment?'],
      actions: [{ label: 'Login to Book', to: '/login' }]
    };
  }

  // 10. Pharmacy & Medicines Overview
  if (matchesAny(q, ['pharmacy', 'medicine', 'drug', 'beheth', 'dispense', 'prescription', 'tablet', 'stock'])) {
    const lines = medicines.map((m) => {
      const status =
        m.stockQuantity <= 0
          ? 'Out of Stock'
          : m.stockQuantity <= m.reorderLevel
            ? 'Low Stock'
            : 'In Stock';
      return `• **${m.name}** (${m.strength} ${m.dosageForm}) — **${formatLkr(m.unitPrice)}** [${status}]`;
    });
    return {
      reply: `💊 **MetroCare Hospital Pharmacy (${medicines.length} Live Medicines)**\n\n**Hours:** Daily 6:00 AM – 10:00 PM • **Suppliers:** SPC, Hemas, Sunshine Healthcare, George Steuart Health\n\n${lines.join('\n')}\n\nAll medicines undergo strict expiry & batch verification before dispensing.`,
      suggestions: ['How to pay bills?', 'Lab test prices', 'Call center details']
    };
  }

  // 11. Laboratory Tests & Prices Overview
  if (matchesAny(q, ['lab', 'laboratory', 'test', 'blood', 'report', 'sample', 'diagnostic'])) {
    const lines = labTests.map(
      (t) => `• **${t.name}** (\`${t.testCode}\`) — **${formatLkr(t.price)}** (~${t.turnaroundHours}h)`
    );
    return {
      reply: `🧪 **Clinical Laboratory & Diagnostics (${labTests.length} Tests — Live LKR Prices)**\n\n**Location:** Tower B, Ground Floor • **Hours:** Daily 6:00 AM – 10:00 PM\n\n${lines.join('\n')}\n\nOnce verified by our MLT team, lab reports appear automatically in both your Doctor's Dashboard and your Patient Portal.`,
      suggestions: ['Pharmacy details', 'How to book an appointment?', 'Call center details']
    };
  }

  // 12. Wards, ICU & Live Bed Availability
  if (matchesAny(q, ['ward', 'bed', 'icu', 'nicu', 'room', 'suite', 'admit', 'admission', 'inpatient'])) {
    let totalBeds = 0;
    let totalAvailable = 0;
    const lines = wards.map((w) => {
      const st = bedStats.get(String(w._id)) || { total: 0, available: 0 };
      totalBeds += st.total;
      totalAvailable += st.available;
      return `• **${w.name}** (${w.type}, ${w.floor || 'Main Wing'})\n  Daily Rate: **${formatLkr(w.dailyRate)}/day** • Beds: **${st.available} Available** / ${st.total} Total`;
    });
    return {
      reply: `🛏️ **Hospital Wards, ICU & Live Bed Availability (${totalAvailable}/${totalBeds} Beds Open)**\n\n${lines.join('\n\n')}\n\nFor 24/7 admissions, call **+94 11 269 1111** or visit the Inpatient Admissions Desk.`,
      suggestions: ['Call center details', 'All departments', 'How to pay bills?']
    };
  }

  // 13. Departments Directory
  if (matchesAny(q, ['department', 'unit', 'clinic', 'floor', 'wing', 'service'])) {
    const lines = departments.map(
      (d) =>
        `• **${d.name}** (\`${d.code}\`) — ${d.location || 'Main Tower'} (Ext. ${d.contactExtension || '4000'})`
    );
    return {
      reply: `🏥 **MetroCare Clinical Departments (${departments.length} Active Units)**\n\n${lines.join('\n')}\n\nAsk me about any department to see its specialist doctors and LKR fees!`,
      suggestions: ['All specialist doctors', 'Ward & ICU rates', 'How to book an appointment?']
    };
  }

  // 14. Full Hospital Workflow / System Capabilities
  if (matchesAny(q, ['workflow', 'journey', 'process', 'system', 'hms', 'role', 'nurse', 'feature'])) {
    return {
      reply: `🔄 **Complete 8-Step MetroCare Hospital Patient Journey**\n\n1. **Patient Registration & Booking** — Self-register (\`/register\`) or Reception books \`APT-*\` (Confirmed).\n2. **Hospital Check-In** — Reception marks Checked In → auto-creates \`OPD-*\` visit in Doctor's queue.\n3. **Doctor Consultation** — Doctor reviews history, records vitals, diagnosis & orders optional Labs/Rx.\n4. **Clinical Laboratory** — Sample collection → processing → verified results sent to Doctor & Patient.\n5. **Pharmacy Dispensing** — Expiry-safe, atomic stock dispensing with server pricing.\n6. **Invoice Generation** — Accountant generates one combined LKR bill (\`INV-*\`).\n7. **Online Payment & Verification** — Patient clicks **Pay Now** → Accountant clicks **Verify & Approve** (or walk-in cashier).\n8. **Auto Completion & History** — Visit auto-completes; complete medical history & receipts stay accessible in your portal.`,
      suggestions: ['How to book an appointment?', 'How to pay bills?', 'All specialist doctors'],
      actions: [{ label: 'Create Patient Account', to: '/register' }]
    };
  }

  // 15. Smart Fallback
  return {
    reply: `I'm here to help with anything at **MetroCare Hospital Colombo**! I didn't find an exact match for "${message}", but you can ask me about:\n\n• **Appointments:** "How to book an appointment?"\n• **Doctors & Fees:** "Show all doctors" or "Cardiology doctors" or "Dr. Chathura"\n• **Laboratory:** "Lab test prices" or "FBC price" or "Dengue test"\n• **Pharmacy:** "Pharmacy details" or "Panadol price"\n• **Wards & ICU:** "Ward & ICU bed rates"\n• **Billing:** "How to pay my bill online?"\n• **Contact:** "Call center & emergency hotline"\n\nOr call our 24/7 desk directly at **+94 11 269 1111**.`,
    suggestions: [
      'How to book an appointment?',
      'All specialist doctors',
      'Lab test prices',
      'Pharmacy details',
      'Call center & emergency'
    ]
  };
}
