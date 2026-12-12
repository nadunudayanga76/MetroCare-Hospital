import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { logger } from '../config/logger';
import { ROLE_CODES, RoleCode } from '../constants/roles';
import { AdmissionModel } from '../models/Admission.model';
import { AppointmentModel } from '../models/Appointment.model';
import { AttendanceModel } from '../models/Attendance.model';
import { BedModel } from '../models/Bed.model';
import { DepartmentModel } from '../models/Department.model';
import { DoctorModel } from '../models/Doctor.model';
import { EmployeeModel } from '../models/Employee.model';
import { InvoiceModel } from '../models/Invoice.model';
import { InvoiceItemModel } from '../models/InvoiceItem.model';
import { LabRequestModel } from '../models/LabRequest.model';
import { LabResultModel } from '../models/LabResult.model';
import { LaboratoryTestModel } from '../models/LaboratoryTest.model';
import { MedicalRecordModel } from '../models/MedicalRecord.model';
import { MedicineModel } from '../models/Medicine.model';
import { MedicineCategoryModel } from '../models/MedicineCategory.model';
import { NursingNoteModel } from '../models/NursingNote.model';
import { OutpatientVisitModel } from '../models/OutpatientVisit.model';
import { PatientModel } from '../models/Patient.model';
import { PaymentModel } from '../models/Payment.model';
import { PrescriptionModel } from '../models/Prescription.model';
import { RoleModel } from '../models/Role.model';
import { StockMovementModel } from '../models/StockMovement.model';
import { SupplierModel } from '../models/Supplier.model';
import { UserModel } from '../models/User.model';
import { WardModel } from '../models/Ward.model';
import { hashPassword } from '../utils/crypto';
import { generateSequentialId } from '../utils/idGenerator';
import { seedRolesAndPermissions } from './seedRolesAndPermissions';

const STANDARD_MON_SAT_SCHEDULE = [
  { dayOfWeek: 1, startTime: '08:30', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
  { dayOfWeek: 2, startTime: '08:30', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
  { dayOfWeek: 3, startTime: '08:30', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
  { dayOfWeek: 4, startTime: '08:30', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
  { dayOfWeek: 5, startTime: '08:30', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
  { dayOfWeek: 6, startTime: '09:00', endTime: '13:30', slotDurationMinutes: 30, isAvailable: true }
];

const DEPARTMENTS_SEED = [
  { code: 'CARD', name: 'Cardiology', location: 'Tower A, Floor 3', contactExtension: '4100', description: 'Interventional cardiology, echocardiography, and cardiac care.' },
  { code: 'GMED', name: 'General Medicine', location: 'Tower A, Floor 2', contactExtension: '4200', description: 'Internal medicine, chronic disease management, and adult primary care.' },
  { code: 'PEDI', name: 'Pediatrics & Neonatology', location: 'Tower B, Floor 2', contactExtension: '4300', description: 'Child healthcare, immunization, and neonatal care.' },
  { code: 'OBGY', name: 'Obstetrics & Gynecology', location: 'Tower B, Floor 3', contactExtension: '4400', description: 'Maternity, antenatal clinics, and women’s surgical care.' },
  { code: 'ORTH', name: 'Orthopedic Surgery', location: 'Tower A, Floor 4', contactExtension: '4500', description: 'Joint replacement, trauma orthopedics, and sports injuries.' },
  { code: 'NEUR', name: 'Neurology', location: 'Tower A, Floor 5', contactExtension: '4600', description: 'Stroke management, epilepsy, and neuro-diagnostics.' },
  { code: 'DERM', name: 'Dermatology', location: 'Tower C, Floor 1', contactExtension: '4700', description: 'Clinical dermatology and skin laser therapeutics.' },
  { code: 'ENT', name: 'ENT & Head-Neck Surgery', location: 'Tower C, Floor 2', contactExtension: '4800', description: 'Ear, nose, throat, and audiology services.' },
  { code: 'DIAG', name: 'Clinical Diagnostics & Lab', location: 'Tower B, Ground Floor', contactExtension: '4900', description: '24/7 clinical pathology, biochemistry, hematology, and imaging.' },
  { code: 'EMER', name: 'Emergency & Trauma Care', location: 'Main Wing, Ground Floor', contactExtension: '4000', description: '24-hour Accident & Emergency resuscitation and trauma response.' }
];

const DOCTORS_SEED: Array<{
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  deptCode: string;
  licenseNumber: string;
  specialization: string;
  qualifications: string[];
  experienceYears: number;
  consultationFee: number;
  bio: string;
}> = [
  { username: 'dr.chathura', firstName: 'Chathura', lastName: 'Jayawardena', phone: '+94 77 210 1001', deptCode: 'CARD', licenseNumber: 'SLMC-10421', specialization: 'Senior Consultant Interventional Cardiologist', qualifications: ['MBBS (Colombo)', 'MD (Medicine)', 'MRCP (UK)', 'FACC'], experienceYears: 18, consultationFee: 5500, bio: 'Specializes in coronary angiography, stenting, and complex heart failure management.' },
  { username: 'dr.roshan', firstName: 'Roshan', lastName: 'Perera', phone: '+94 77 210 1002', deptCode: 'CARD', licenseNumber: 'SLMC-10422', specialization: 'Consultant Electrophysiologist & Cardiologist', qualifications: ['MBBS (Peradeniya)', 'MD (Colombo)', 'MRCP (UK)'], experienceYears: 13, consultationFee: 4800, bio: 'Focuses on cardiac arrhythmias, pacemaker implantation, and preventive cardiology.' },
  { username: 'dr.dilini', firstName: 'Dilini', lastName: 'Wickramasinghe', phone: '+94 77 210 1003', deptCode: 'GMED', licenseNumber: 'SLMC-10423', specialization: 'Senior Consultant Physician (Internal Medicine)', qualifications: ['MBBS (Colombo)', 'MD (Medicine)', 'FCCP'], experienceYears: 16, consultationFee: 4200, bio: 'Expert in diabetes, hypertension, thyroid disorders, and complex multi-system illnesses.' },
  { username: 'dr.tharindu', firstName: 'Tharindu', lastName: 'Fernando', phone: '+94 77 210 1004', deptCode: 'GMED', licenseNumber: 'SLMC-10424', specialization: 'Consultant General & Respiratory Physician', qualifications: ['MBBS (Kelaniya)', 'MD (Colombo)', 'MRCP (UK)'], experienceYears: 11, consultationFee: 3800, bio: 'Specializes in asthma, COPD, dengue management, and acute medical admissions.' },
  { username: 'dr.kasun', firstName: 'Kasun', lastName: 'Bandara', phone: '+94 77 210 1005', deptCode: 'PEDI', licenseNumber: 'SLMC-10425', specialization: 'Consultant Pediatrician', qualifications: ['MBBS (Peradeniya)', 'MD (Paediatrics)', 'DCH'], experienceYears: 14, consultationFee: 4000, bio: 'Comprehensive newborn, childhood developmental, and pediatric infectious disease care.' },
  { username: 'dr.nimali', firstName: 'Nimali', lastName: 'Senanayake', phone: '+94 77 210 1006', deptCode: 'PEDI', licenseNumber: 'SLMC-10426', specialization: 'Consultant Neonatologist & Pediatrician', qualifications: ['MBBS (Colombo)', 'MD (Paediatrics)', 'MRCPCH (UK)'], experienceYears: 12, consultationFee: 4500, bio: 'Dedicated to premature infant care, pediatric nutrition, and childhood allergy clinics.' },
  { username: 'dr.anushka', firstName: 'Anushka', lastName: 'De Silva', phone: '+94 77 210 1007', deptCode: 'OBGY', licenseNumber: 'SLMC-10427', specialization: 'Consultant Obstetrician & Gynecologist (VOG)', qualifications: ['MBBS (Colombo)', 'MS (Obs & Gyn)', 'MRCOG (UK)'], experienceYears: 17, consultationFee: 5000, bio: 'High-risk obstetrics, minimally invasive laparoscopic gynecology, and antenatal care.' },
  { username: 'dr.sachini', firstName: 'Sachini', lastName: 'Gunasekara', phone: '+94 77 210 1008', deptCode: 'OBGY', licenseNumber: 'SLMC-10428', specialization: 'Consultant Gynecologist & Fertility Specialist', qualifications: ['MBBS (Jayewardenepura)', 'MD (Obs & Gyn)'], experienceYears: 10, consultationFee: 4500, bio: 'Reproductive endocrinology, maternal health, and painless delivery management.' },
  { username: 'dr.ruwan', firstName: 'Ruwan', lastName: 'Rajapaksa', phone: '+94 77 210 1009', deptCode: 'ORTH', licenseNumber: 'SLMC-10429', specialization: 'Senior Consultant Orthopedic & Joint Surgeon', qualifications: ['MBBS (Colombo)', 'MS (Surgery)', 'FRCS (Orth)'], experienceYears: 20, consultationFee: 5800, bio: 'Total knee & hip replacement, arthroscopic ACL reconstruction, and spine trauma.' },
  { username: 'dr.pradeep', firstName: 'Pradeep', lastName: 'Karunaratne', phone: '+94 77 210 1010', deptCode: 'ORTH', licenseNumber: 'SLMC-10430', specialization: 'Consultant Trauma & Sports Orthopedic Surgeon', qualifications: ['MBBS (Ruhuna)', 'MS (Orthopaedics)'], experienceYears: 11, consultationFee: 4500, bio: 'Fracture fixation, shoulder arthroscopy, and sports injury rehabilitation.' },
  { username: 'dr.mahesh', firstName: 'Mahesh', lastName: 'Wijesinghe', phone: '+94 77 210 1011', deptCode: 'NEUR', licenseNumber: 'SLMC-10431', specialization: 'Senior Consultant Neurologist', qualifications: ['MBBS (Colombo)', 'MD (Medicine)', 'MRCP (Neurology)'], experienceYears: 19, consultationFee: 6000, bio: 'Stroke thrombolysis, epilepsy care, Parkinson’s disease, and headache clinics.' },
  { username: 'dr.sanduni', firstName: 'Sanduni', lastName: 'Ekanayake', phone: '+94 77 210 1012', deptCode: 'NEUR', licenseNumber: 'SLMC-10432', specialization: 'Consultant Neurologist & Neurophysiologist', qualifications: ['MBBS (Peradeniya)', 'MD (Medicine)', 'Board Cert. Neurology'], experienceYears: 9, consultationFee: 5000, bio: 'EEG/EMG diagnostics, neuromuscular disorders, and neuro-rehabilitation.' },
  { username: 'dr.kavindi', firstName: 'Kavindi', lastName: 'Samarasinghe', phone: '+94 77 210 1013', deptCode: 'DERM', licenseNumber: 'SLMC-10433', specialization: 'Consultant Dermatologist', qualifications: ['MBBS (Colombo)', 'MD (Dermatology)'], experienceYears: 12, consultationFee: 4200, bio: 'Eczema, psoriasis, acne management, and clinical dermatoscopy.' },
  { username: 'dr.nuwan', firstName: 'Nuwan', lastName: 'Jayasinghe', phone: '+94 77 210 1014', deptCode: 'DERM', licenseNumber: 'SLMC-10434', specialization: 'Consultant Clinical & Aesthetic Dermatologist', qualifications: ['MBBS (Kelaniya)', 'MD (Dermatology)'], experienceYears: 8, consultationFee: 4000, bio: 'Skin allergy testing, pediatric dermatology, and minor dermatological procedures.' },
  { username: 'dr.asanka', firstName: 'Asanka', lastName: 'Herath', phone: '+94 77 210 1015', deptCode: 'ENT', licenseNumber: 'SLMC-10435', specialization: 'Consultant ENT & Head-Neck Surgeon', qualifications: ['MBBS (Peradeniya)', 'MS (Otolaryngology)', 'FRCS (ENT)'], experienceYears: 15, consultationFee: 4600, bio: 'Endoscopic sinus surgery, cochlear audiology, and thyroid/neck surgery.' },
  { username: 'dr.ishara', firstName: 'Ishara', lastName: 'Ratnayake', phone: '+94 77 210 1016', deptCode: 'ENT', licenseNumber: 'SLMC-10436', specialization: 'Consultant ENT & Vertigo Specialist', qualifications: ['MBBS (Colombo)', 'MS (ENT)'], experienceYears: 9, consultationFee: 4000, bio: 'Pediatric tonsil/adenoid surgery, sleep apnea, and balance disorders.' },
  { username: 'dr.chaminda', firstName: 'Chaminda', lastName: 'Dissanayake', phone: '+94 77 210 1017', deptCode: 'DIAG', licenseNumber: 'SLMC-10437', specialization: 'Consultant Clinical Pathologist & Hematologist', qualifications: ['MBBS (Colombo)', 'MD (Haematology)', 'FRCPath'], experienceYears: 16, consultationFee: 4500, bio: 'Oversees diagnostic hematology, coagulation studies, and clinical laboratory QA.' },
  { username: 'dr.hashini', firstName: 'Hashini', lastName: 'Pathirana', phone: '+94 77 210 1018', deptCode: 'DIAG', licenseNumber: 'SLMC-10438', specialization: 'Consultant Radiologist & Interventional Imaging', qualifications: ['MBBS (Jayewardenepura)', 'MD (Radiology)', 'FRCR (UK)'], experienceYears: 11, consultationFee: 4800, bio: 'CT, MRI, Doppler ultrasound, and image-guided diagnostic biopsies.' },
  { username: 'dr.lahiru', firstName: 'Lahiru', lastName: 'Abeysekera', phone: '+94 77 210 1019', deptCode: 'EMER', licenseNumber: 'SLMC-10439', specialization: 'Consultant Emergency Physician', qualifications: ['MBBS (Colombo)', 'MD (Emergency Medicine)', 'MRCEM'], experienceYears: 12, consultationFee: 3500, bio: 'Leads 24/7 acute trauma resuscitation, cardiac arrest response, and urgent triage.' },
  { username: 'dr.malsha', firstName: 'Malsha', lastName: 'Weerasinghe', phone: '+94 77 210 1020', deptCode: 'EMER', licenseNumber: 'SLMC-10440', specialization: 'Emergency & Acute Care Physician', qualifications: ['MBBS (Ruhuna)', 'MD (Emergency Medicine)'], experienceYears: 8, consultationFee: 3500, bio: 'Specializes in acute poisoning, pediatric emergencies, and rapid emergency stabilization.' }
];

const NURSES_SEED: Array<{
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  deptCode: string;
  jobTitle: string;
}> = [
  { username: 'nurse.nadeesha', firstName: 'Nadeesha', lastName: 'Kumari', phone: '+94 71 320 2001', deptCode: 'CARD', jobTitle: 'Senior Cardiac ICU Nursing Officer' },
  { username: 'nurse.thilini', firstName: 'Thilini', lastName: 'Madushani', phone: '+94 71 320 2002', deptCode: 'CARD', jobTitle: 'Cardiology Step-Down Ward Nurse' },
  { username: 'nurse.chamari', firstName: 'Chamari', lastName: 'Sewwandi', phone: '+94 71 320 2003', deptCode: 'GMED', jobTitle: 'Senior Medical Ward Nursing Officer' },
  { username: 'nurse.hiruni', firstName: 'Hiruni', lastName: 'Hansika', phone: '+94 71 320 2004', deptCode: 'GMED', jobTitle: 'OPD Clinical Triage Nurse' },
  { username: 'nurse.dilrukshi', firstName: 'Dilrukshi', lastName: 'Perera', phone: '+94 71 320 2005', deptCode: 'PEDI', jobTitle: 'Senior Pediatric Nursing Officer' },
  { username: 'nurse.gayanthi', firstName: 'Gayanthi', lastName: 'Silva', phone: '+94 71 320 2006', deptCode: 'PEDI', jobTitle: 'NICU & Immunization Nurse' },
  { username: 'nurse.shashikala', firstName: 'Shashikala', lastName: 'Jayasuriya', phone: '+94 71 320 2007', deptCode: 'OBGY', jobTitle: 'Senior Maternity & Labour Room Nurse' },
  { username: 'nurse.upeksha', firstName: 'Upeksha', lastName: 'Fernando', phone: '+94 71 320 2008', deptCode: 'OBGY', jobTitle: 'Antenatal Clinic Nursing Officer' },
  { username: 'nurse.nirosha', firstName: 'Nirosha', lastName: 'Ranasinghe', phone: '+94 71 320 2009', deptCode: 'ORTH', jobTitle: 'Orthopedic Theatre Nursing Officer' },
  { username: 'nurse.madhavi', firstName: 'Madhavi', lastName: 'Wijeratne', phone: '+94 71 320 2010', deptCode: 'ORTH', jobTitle: 'Surgical Ward Nursing Officer' },
  { username: 'nurse.sewwandi', firstName: 'Sewwandi', lastName: 'Bandara', phone: '+94 71 320 2011', deptCode: 'NEUR', jobTitle: 'Neurology & Stroke Unit Nurse' },
  { username: 'nurse.anoma', firstName: 'Anoma', lastName: 'Liyanage', phone: '+94 71 320 2012', deptCode: 'NEUR', jobTitle: 'Senior High-Dependency Unit Nurse' },
  { username: 'nurse.pavithra', firstName: 'Pavithra', lastName: 'Gamage', phone: '+94 71 320 2013', deptCode: 'DERM', jobTitle: 'Dermatology Procedure Nurse' },
  { username: 'nurse.subhashini', firstName: 'Subhashini', lastName: 'Rodrigo', phone: '+94 71 320 2014', deptCode: 'DERM', jobTitle: 'Outpatient Clinic Nursing Officer' },
  { username: 'nurse.lakshika', firstName: 'Lakshika', lastName: 'Mendis', phone: '+94 71 320 2015', deptCode: 'ENT', jobTitle: 'ENT Theatre & Recovery Nurse' },
  { username: 'nurse.dinithi', firstName: 'Dinithi', lastName: 'Fonseka', phone: '+94 71 320 2016', deptCode: 'ENT', jobTitle: 'ENT Outpatient Nursing Officer' },
  { username: 'nurse.kushani', firstName: 'Kushani', lastName: 'Peiris', phone: '+94 71 320 2017', deptCode: 'DIAG', jobTitle: 'Phlebotomy & Diagnostics Nurse' },
  { username: 'nurse.chathurika', firstName: 'Chathurika', lastName: 'Alwis', phone: '+94 71 320 2018', deptCode: 'DIAG', jobTitle: 'Radiology & Contrast Care Nurse' },
  { username: 'nurse.hasini', firstName: 'Hasini', lastName: 'Jayaweera', phone: '+94 71 320 2019', deptCode: 'EMER', jobTitle: 'Senior Emergency Trauma Nurse' },
  { username: 'nurse.rashmi', firstName: 'Rashmi', lastName: 'De Zoysa', phone: '+94 71 320 2020', deptCode: 'EMER', jobTitle: 'Emergency Resuscitation Nursing Officer' }
];

const PATIENTS_SEED: Array<{
  firstName: string;
  lastName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
  phone: string;
  email: string;
  street: string;
  city: string;
  ecName: string;
  ecRel: string;
  ecPhone: string;
  allergies: string[];
  conditions: string[];
  portalUsername?: string;
}> = [
  { firstName: 'Kasun', lastName: 'Wijesekara', dob: '1988-04-12', gender: 'Male', bloodGroup: 'O+', phone: '+94 77 412 1001', email: 'kasun.wijesekara@example.lk', street: '45 Nawala Road', city: 'Nugegoda', ecName: 'Nimali Wijesekara', ecRel: 'Spouse', ecPhone: '+94 77 412 1002', allergies: ['Penicillin'], conditions: ['Mild Hypertension'], portalUsername: 'kasun.patient' },
  { firstName: 'Kavindu', lastName: 'Perera', dob: '1996-08-22', gender: 'Male', bloodGroup: 'A+', phone: '+94 77 412 1003', email: 'kavindu.perera@example.lk', street: '118 Galle Road', city: 'Dehiwala', ecName: 'Sunil Perera', ecRel: 'Father', ecPhone: '+94 77 412 1004', allergies: [], conditions: [] },
  { firstName: 'Sandamali', lastName: 'Rathnayake', dob: '1979-11-05', gender: 'Female', bloodGroup: 'B+', phone: '+94 71 412 1005', email: 'sandamali.r@example.lk', street: '24 Peradeniya Road', city: 'Kandy', ecName: 'Ajith Rathnayake', ecRel: 'Spouse', ecPhone: '+94 71 412 1006', allergies: ['Sulfa drugs'], conditions: ['Type 2 Diabetes'] },
  { firstName: 'Nimal', lastName: 'Jayakody', dob: '1965-02-19', gender: 'Male', bloodGroup: 'A+', phone: '+94 77 412 1007', email: 'nimal.jayakody@example.lk', street: '72 High Level Road', city: 'Maharagama', ecName: 'Kamani Jayakody', ecRel: 'Spouse', ecPhone: '+94 77 412 1008', allergies: [], conditions: ['Coronary Artery Disease', 'Hypertension'] },
  { firstName: 'Tharushi', lastName: 'Silva', dob: '1993-06-14', gender: 'Female', bloodGroup: 'O-', phone: '+94 76 412 1009', email: 'tharushi.silva@example.lk', street: '15 Kotte Road', city: 'Sri Jayawardenepura Kotte', ecName: 'Rohan Silva', ecRel: 'Brother', ecPhone: '+94 76 412 1010', allergies: ['Dust mites'], conditions: ['Asthma'] },
  { firstName: 'Dilan', lastName: 'Fernando', dob: '1984-09-30', gender: 'Male', bloodGroup: 'B+', phone: '+94 77 412 1011', email: 'dilan.fernando@example.lk', street: '88 Lewis Place', city: 'Negombo', ecName: 'Shirani Fernando', ecRel: 'Mother', ecPhone: '+94 77 412 1012', allergies: [], conditions: ['Dyslipidemia'] },
  { firstName: 'Ishani', lastName: 'Madushika', dob: '2000-01-17', gender: 'Female', bloodGroup: 'AB+', phone: '+94 71 412 1013', email: 'ishani.m@example.lk', street: '33 Colombo Road', city: 'Gampaha', ecName: 'Chandra Kumara', ecRel: 'Father', ecPhone: '+94 71 412 1014', allergies: [], conditions: [] },
  { firstName: 'Saman', lastName: 'Edirisinghe', dob: '1971-07-08', gender: 'Male', bloodGroup: 'O+', phone: '+94 77 412 1015', email: 'saman.edirisinghe@example.lk', street: '61 Wakwella Road', city: 'Galle', ecName: 'Malkanthi Edirisinghe', ecRel: 'Spouse', ecPhone: '+94 77 412 1016', allergies: ['Aspirin'], conditions: ['Atrial Fibrillation'] },
  { firstName: 'Piumi', lastName: 'Hansamali', dob: '1991-03-25', gender: 'Female', bloodGroup: 'A-', phone: '+94 76 412 1017', email: 'piumi.h@example.lk', street: '19 Negombo Road', city: 'Kurunegala', ecName: 'Prasanna Bandara', ecRel: 'Spouse', ecPhone: '+94 76 412 1018', allergies: [], conditions: ['Hypothyroidism'] },
  { firstName: 'Chamikara', lastName: 'Gunathilaka', dob: '1982-12-03', gender: 'Male', bloodGroup: 'B-', phone: '+94 77 412 1019', email: 'chamikara.g@example.lk', street: '94 Old Galle Road', city: 'Moratuwa', ecName: 'Dilani Gunathilaka', ecRel: 'Spouse', ecPhone: '+94 77 412 1020', allergies: [], conditions: ['Lower Back Disc Herniation'] },
  { firstName: 'Achini', lastName: 'Liyanarachchi', dob: '1998-05-11', gender: 'Female', bloodGroup: 'O+', phone: '+94 71 412 1021', email: 'achini.l@example.lk', street: '12 Main Street', city: 'Panadura', ecName: 'Wasantha Liyanarachchi', ecRel: 'Father', ecPhone: '+94 71 412 1022', allergies: ['Shellfish'], conditions: [] },
  { firstName: 'Roshantha', lastName: 'Amarasekara', dob: '1968-10-21', gender: 'Male', bloodGroup: 'A+', phone: '+94 77 412 1023', email: 'roshantha.a@example.lk', street: '55 Tangalle Road', city: 'Matara', ecName: 'Deepika Amarasekara', ecRel: 'Spouse', ecPhone: '+94 77 412 1024', allergies: [], conditions: ['Type 2 Diabetes', 'Hypertension'] },
  { firstName: 'Nethmi', lastName: 'Kularatne', dob: '2016-04-02', gender: 'Female', bloodGroup: 'B+', phone: '+94 77 412 1025', email: 'kularatne.family@example.lk', street: '28 Havelock Road', city: 'Colombo 05', ecName: 'Ruwan Kularatne', ecRel: 'Father', ecPhone: '+94 77 412 1026', allergies: [], conditions: ['Seasonal Allergic Rhinitis'] },
  { firstName: 'Janaka', lastName: 'Subasinghe', dob: '1976-08-15', gender: 'Male', bloodGroup: 'O+', phone: '+94 71 412 1027', email: 'janaka.s@example.lk', street: '40 Bandaranayake Mawatha', city: 'Ratnapura', ecName: 'Kumuduni Subasinghe', ecRel: 'Spouse', ecPhone: '+94 71 412 1028', allergies: [], conditions: ['Migraine'] },
  { firstName: 'Hasanthi', lastName: 'Madduma', dob: '1986-01-29', gender: 'Female', bloodGroup: 'AB-', phone: '+94 76 412 1029', email: 'hasanthi.m@example.lk', street: '17 Station Road', city: 'Kalutara', ecName: 'Priyantha Madduma', ecRel: 'Spouse', ecPhone: '+94 76 412 1030', allergies: ['Ibuprofen'], conditions: [] }
];

const LAB_TESTS_SEED = [
  { testCode: 'FBC', name: 'Full Blood Count (FBC)', category: 'Hematology', specimenType: 'Whole Blood (EDTA)', price: 1250, turnaroundHours: 4 },
  { testCode: 'FBS', name: 'Fasting Blood Sugar (FBS)', category: 'Biochemistry', specimenType: 'Fluoride Plasma', price: 650, turnaroundHours: 3 },
  { testCode: 'LIPID', name: 'Lipid Profile (Total, LDL, HDL, TG)', category: 'Biochemistry', specimenType: 'Fasting Serum', price: 3200, turnaroundHours: 6 },
  { testCode: 'HBA1C', name: 'HbA1c (Glycated Hemoglobin)', category: 'Biochemistry', specimenType: 'Whole Blood (EDTA)', price: 2800, turnaroundHours: 8 },
  { testCode: 'LFT', name: 'Liver Function Test (LFT)', category: 'Biochemistry', specimenType: 'Serum', price: 3600, turnaroundHours: 6 },
  { testCode: 'RFT', name: 'Renal Function & Electrolytes (RFT)', category: 'Biochemistry', specimenType: 'Serum', price: 3400, turnaroundHours: 6 },
  { testCode: 'DENGUE-NS1', name: 'Dengue NS1 Antigen Rapid Test', category: 'Microbiology', specimenType: 'Serum', price: 2900, turnaroundHours: 2 },
  { testCode: 'CRP', name: 'C-Reactive Protein (CRP Quantitative)', category: 'Immunology', specimenType: 'Serum', price: 1800, turnaroundHours: 4 },
  { testCode: 'THYROID', name: 'Thyroid Profile (TSH, Free T3, Free T4)', category: 'Endocrinology', specimenType: 'Serum', price: 4500, turnaroundHours: 12 },
  { testCode: 'UFR', name: 'Urine Full Report (UFR)', category: 'Clinical Pathology', specimenType: 'Mid-Stream Urine', price: 850, turnaroundHours: 2 },
  { testCode: 'TROP-I', name: 'High-Sensitivity Troponin-I', category: 'Cardiology Diagnostics', specimenType: 'Serum', price: 5500, turnaroundHours: 2 },
  { testCode: 'ECG-12', name: '12-Lead Electrocardiogram (ECG)', category: 'Cardiology Diagnostics', specimenType: 'Non-Invasive Trace', price: 1600, turnaroundHours: 1 }
];

async function clearAllOperationalCollections(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection not established');

  const collections = await db.collections();
  for (const col of collections) {
    await col.deleteMany({});
  }
  logger.info(
    { dbName: db.databaseName, clearedCollections: collections.length },
    'Cleared all existing collections in database before fresh Sri Lankan seed'
  );
}

/**
 * Seeds a complete, professional Sri Lankan Hospital Management System dataset
 * priced in LKR with 10 Departments, 20 Specialist Doctors, 20 Nurses,
 * 12 Core Staff, 15 Sri Lankan Patients, 6 Wards (24 Beds), 12 Lab Tests,
 * 16 Medicines, and live interconnected clinical & billing journeys.
 */
export async function runDemoSeed(options: { reset?: boolean } = {}): Promise<void> {
  if (options.reset) {
    await clearAllOperationalCollections();
  }

  await seedRolesAndPermissions();

  const existingAdmin = await UserModel.findOne({ username: 'admin' }).lean();
  if (existingAdmin && !options.reset) {
    logger.info('Demo dataset already seeded (user "admin" exists). Pass --reset to recreate.');
    return;
  }

  const demoPasswordHash = await hashPassword('MetroCare@2026!');
  const roles = await RoleModel.find().lean();
  const roleMap = new Map<RoleCode, typeof roles[number]['_id']>(
    roles.map((r) => [r.code as RoleCode, r._id])
  );

  // 1. 10 Clinical Departments
  const createdDepts = await DepartmentModel.create(DEPARTMENTS_SEED);
  const deptMap = new Map(createdDepts.map((d) => [d.code, d]));

  // 2. Core Administrative & Operational Staff (Sri Lankan Names)
  const coreStaffDefs: Array<{
    username: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    roleCode: RoleCode;
    deptCode: string;
    jobTitle: string;
  }> = [
    { username: 'admin', email: 'admin@metrocare.lk', firstName: 'Sanjeewa', lastName: 'Wickramaratne', phone: '+94 77 100 0001', roleCode: ROLE_CODES.ADMIN, deptCode: 'GMED', jobTitle: 'Hospital Director & Chief Administrator' },
    { username: 'reception', email: 'reception@metrocare.lk', firstName: 'Amaya', lastName: 'Gunawardena', phone: '+94 77 100 0101', roleCode: ROLE_CODES.RECEPTIONIST, deptCode: 'GMED', jobTitle: 'Lead Front Office Receptionist' },
    { username: 'reception.opd', email: 'opd.desk@metrocare.lk', firstName: 'Nethmini', lastName: 'Alahakoon', phone: '+94 77 100 0102', roleCode: ROLE_CODES.RECEPTIONIST, deptCode: 'EMER', jobTitle: 'OPD Registration Coordinator' },
    { username: 'reception.ipd', email: 'admissions@metrocare.lk', firstName: 'Isuru', lastName: 'Samaraweera', phone: '+94 77 100 0103', roleCode: ROLE_CODES.RECEPTIONIST, deptCode: 'CARD', jobTitle: 'Inpatient Admissions Officer' },
    { username: 'labstaff', email: 'lab@metrocare.lk', firstName: 'Dinesh', lastName: 'Lakmal', phone: '+94 77 100 0201', roleCode: ROLE_CODES.LAB_STAFF, deptCode: 'DIAG', jobTitle: 'Chief Medical Laboratory Technologist' },
    { username: 'lab.heme', email: 'hematology@metrocare.lk', firstName: 'Shashini', lastName: 'Thilakarathna', phone: '+94 77 100 0202', roleCode: ROLE_CODES.LAB_STAFF, deptCode: 'DIAG', jobTitle: 'Senior Hematology MLT' },
    { username: 'lab.biochem', email: 'biochem@metrocare.lk', firstName: 'Gayan', lastName: 'Madusanka', phone: '+94 77 100 0203', roleCode: ROLE_CODES.LAB_STAFF, deptCode: 'DIAG', jobTitle: 'Clinical Biochemistry MLT' },
    { username: 'pharmacist', email: 'pharmacy@metrocare.lk', firstName: 'Tharushi', lastName: 'Nanayakkara', phone: '+94 77 100 0301', roleCode: ROLE_CODES.PHARMACIST, deptCode: 'GMED', jobTitle: 'Chief Hospital Pharmacist' },
    { username: 'pharm.opd', email: 'opd.pharmacy@metrocare.lk', firstName: 'Buddhika', lastName: 'Seneviratne', phone: '+94 77 100 0302', roleCode: ROLE_CODES.PHARMACIST, deptCode: 'GMED', jobTitle: 'OPD Dispensing Pharmacist' },
    { username: 'pharm.ipd', email: 'ipd.pharmacy@metrocare.lk', firstName: 'Hansini', lastName: 'Wijekoon', phone: '+94 77 100 0303', roleCode: ROLE_CODES.PHARMACIST, deptCode: 'CARD', jobTitle: 'Inpatient Clinical Pharmacist' },
    { username: 'accountant', email: 'finance@metrocare.lk', firstName: 'Nalin', lastName: 'Amarasinghe', phone: '+94 77 100 0401', roleCode: ROLE_CODES.ACCOUNTANT, deptCode: 'GMED', jobTitle: 'Senior Hospital Accountant' },
    { username: 'accounts.billing', email: 'billing@metrocare.lk', firstName: 'Pabasara', lastName: 'Wimalasena', phone: '+94 77 100 0402', roleCode: ROLE_CODES.ACCOUNTANT, deptCode: 'GMED', jobTitle: 'Patient Billing & Cashier Officer' }
  ];

  const coreUsersByUsername = new Map<string, typeof UserModel.prototype>();
  const allEmployees: Array<typeof EmployeeModel.prototype> = [];

  for (let i = 0; i < coreStaffDefs.length; i++) {
    const s = coreStaffDefs[i];
    const dept = deptMap.get(s.deptCode)!;
    const u = await UserModel.create({
      username: s.username,
      email: s.email,
      passwordHash: demoPasswordHash,
      firstName: s.firstName,
      lastName: s.lastName,
      phone: s.phone,
      roleId: roleMap.get(s.roleCode),
      departmentId: dept._id,
      isActive: true
    });
    coreUsersByUsername.set(s.username, u);

    const empCode = await generateSequentialId('EMP', 4, true);
    const emp = await EmployeeModel.create({
      employeeCode: empCode,
      userId: u._id,
      firstName: s.firstName,
      lastName: s.lastName,
      email: s.email,
      phone: s.phone,
      departmentId: dept._id,
      jobTitle: s.jobTitle,
      employmentType: 'Full-Time',
      hireDate: new Date(2022 + (i % 3), i % 12, 1),
      status: 'Active'
    });
    allEmployees.push(emp);
  }

  const adminUser = coreUsersByUsername.get('admin')!;
  const recepUser = coreUsersByUsername.get('reception')!;
  const labUser = coreUsersByUsername.get('labstaff')!;
  const pharmUser = coreUsersByUsername.get('pharmacist')!;
  const acctUser = coreUsersByUsername.get('accountant')!;

  // 3. Register 20 Sri Lankan Specialist Doctors (+ User + Employee)
  const createdDoctors: Array<typeof DoctorModel.prototype> = [];
  for (let i = 0; i < DOCTORS_SEED.length; i++) {
    const d = DOCTORS_SEED[i];
    const dept = deptMap.get(d.deptCode)!;
    const email = `${d.username}@metrocare.lk`;
    const docUser = await UserModel.create({
      username: d.username,
      email,
      passwordHash: demoPasswordHash,
      firstName: d.firstName,
      lastName: d.lastName,
      phone: d.phone,
      roleId: roleMap.get(ROLE_CODES.DOCTOR),
      departmentId: dept._id,
      isActive: true
    });

    const doctorCode = await generateSequentialId('DOC', 4, false);
    const doctorDoc = await DoctorModel.create({
      doctorCode,
      userId: docUser._id,
      departmentId: dept._id,
      licenseNumber: d.licenseNumber,
      specialization: d.specialization,
      qualifications: d.qualifications,
      experienceYears: d.experienceYears,
      consultationFee: d.consultationFee,
      bio: d.bio,
      availabilitySchedule: STANDARD_MON_SAT_SCHEDULE,
      isActive: true
    });
    createdDoctors.push(doctorDoc);

    const empCode = await generateSequentialId('EMP', 4, true);
    const emp = await EmployeeModel.create({
      employeeCode: empCode,
      userId: docUser._id,
      firstName: d.firstName,
      lastName: d.lastName,
      email,
      phone: d.phone,
      departmentId: dept._id,
      jobTitle: d.specialization,
      employmentType: 'Full-Time',
      hireDate: new Date(2019 + (i % 5), i % 12, 5),
      status: 'Active'
    });
    allEmployees.push(emp);
  }

  // 4. Register 20 Sri Lankan Nurses (+ User + Employee)
  const createdNurseUsers: Array<typeof UserModel.prototype> = [];
  for (let i = 0; i < NURSES_SEED.length; i++) {
    const n = NURSES_SEED[i];
    const dept = deptMap.get(n.deptCode)!;
    const email = `${n.username}@metrocare.lk`;
    const nurseUser = await UserModel.create({
      username: n.username,
      email,
      passwordHash: demoPasswordHash,
      firstName: n.firstName,
      lastName: n.lastName,
      phone: n.phone,
      roleId: roleMap.get(ROLE_CODES.NURSE),
      departmentId: dept._id,
      isActive: true
    });
    createdNurseUsers.push(nurseUser);

    const empCode = await generateSequentialId('EMP', 4, true);
    const emp = await EmployeeModel.create({
      employeeCode: empCode,
      userId: nurseUser._id,
      firstName: n.firstName,
      lastName: n.lastName,
      email,
      phone: n.phone,
      departmentId: dept._id,
      jobTitle: n.jobTitle,
      employmentType: 'Full-Time',
      hireDate: new Date(2021 + (i % 4), i % 12, 10),
      status: 'Active'
    });
    allEmployees.push(emp);
  }

  // 5. Register 15 Sri Lankan Patients (including 1 active Patient Portal account)
  const createdPatients: Array<typeof PatientModel.prototype> = [];
  for (const p of PATIENTS_SEED) {
    let portalUserId = undefined;
    if (p.portalUsername) {
      const portalUser = await UserModel.create({
        username: p.portalUsername,
        email: p.email,
        passwordHash: demoPasswordHash,
        firstName: p.firstName,
        lastName: p.lastName,
        phone: p.phone,
        roleId: roleMap.get(ROLE_CODES.PATIENT),
        isActive: true
      });
      portalUserId = portalUser._id;
    }

    const patId = await generateSequentialId('PAT', 6, true);
    const patDoc = await PatientModel.create({
      patientId: patId,
      ...(portalUserId ? { userId: portalUserId } : {}),
      firstName: p.firstName,
      lastName: p.lastName,
      dateOfBirth: new Date(p.dob),
      gender: p.gender,
      bloodGroup: p.bloodGroup,
      contactNumber: p.phone,
      email: p.email,
      address: { street: p.street, city: p.city, country: 'Sri Lanka' },
      emergencyContact: { name: p.ecName, relationship: p.ecRel, phone: p.ecPhone },
      medicalOverview: { allergies: p.allergies, chronicConditions: p.conditions },
      status: 'Active',
      registeredBy: recepUser._id
    });
    createdPatients.push(patDoc);
  }

  // 6. 6 Hospital Wards & 24 Beds (LKR Daily Rates)
  const wardsSpec = [
    { code: 'GMW', name: 'General Medical Ward', type: 'General', deptCode: 'GMED', floor: 'Tower A, Floor 2', dailyRate: 8500, bedCount: 6 },
    { code: 'CSW', name: 'Cardiology Step-Down Ward', type: 'Semi-Private', deptCode: 'CARD', floor: 'Tower A, Floor 3', dailyRate: 18000, bedCount: 4 },
    { code: 'PEDW', name: 'Pediatric & Neonatal Ward', type: 'NICU', deptCode: 'PEDI', floor: 'Tower B, Floor 2', dailyRate: 12000, bedCount: 4 },
    { code: 'SURW', name: 'Orthopedic & Surgical Ward', type: 'Surgical', deptCode: 'ORTH', floor: 'Tower A, Floor 4', dailyRate: 15000, bedCount: 4 },
    { code: 'CICU', name: 'Medical & Cardiac ICU', type: 'ICU', deptCode: 'CARD', floor: 'Tower A, Floor 3', dailyRate: 45000, bedCount: 3 },
    { code: 'EXEC', name: 'Executive Private Suites', type: 'Private', deptCode: 'GMED', floor: 'Tower A, Floor 6', dailyRate: 28000, bedCount: 3 }
  ];

  const wardBedsMap = new Map<string, Array<typeof BedModel.prototype>>();
  const wardByCode = new Map<string, typeof WardModel.prototype>();

  for (const w of wardsSpec) {
    const wardDoc = await WardModel.create({
      code: w.code,
      name: w.name,
      type: w.type,
      departmentId: deptMap.get(w.deptCode)!._id,
      floor: w.floor,
      dailyRate: w.dailyRate
    });
    wardByCode.set(w.code, wardDoc);

    const beds = [];
    for (let b = 1; b <= w.bedCount; b++) {
      const bed = await BedModel.create({
        wardId: wardDoc._id,
        bedNumber: `${w.code}-${String(b).padStart(2, '0')}`,
        status: 'Available'
      });
      beds.push(bed);
    }
    wardBedsMap.set(w.code, beds);
  }

  // 2 Active Inpatients with Nursing Notes
  const cicuWard = wardByCode.get('CICU')!;
  const cicuBed1 = wardBedsMap.get('CICU')![0];
  const adm1Num = await generateSequentialId('ADM', 6, true);
  const adm1 = await AdmissionModel.create({
    admissionNumber: adm1Num,
    patientId: createdPatients[3]._id, // Nimal Jayakody
    admittingDoctorId: createdDoctors[0]._id, // Dr. Chathura Jayawardena
    assignedNurseIds: [createdNurseUsers[0]._id, createdNurseUsers[1]._id],
    departmentId: deptMap.get('CARD')!._id,
    wardId: cicuWard._id,
    bedId: cicuBed1._id,
    admissionReason: 'Post-angioplasty telemetry monitoring',
    status: 'Admitted',
    dailyRateSnapshot: cicuWard.dailyRate,
    admittedBy: recepUser._id
  });
  cicuBed1.status = 'Occupied';
  cicuBed1.currentAdmissionId = adm1._id as never;
  await cicuBed1.save();

  const gmwWard = wardByCode.get('GMW')!;
  const gmwBed1 = wardBedsMap.get('GMW')![0];
  const adm2Num = await generateSequentialId('ADM', 6, true);
  const adm2 = await AdmissionModel.create({
    admissionNumber: adm2Num,
    patientId: createdPatients[2]._id, // Sandamali Rathnayake
    admittingDoctorId: createdDoctors[2]._id, // Dr. Dilini Wickramasinghe
    assignedNurseIds: [createdNurseUsers[2]._id],
    departmentId: deptMap.get('GMED')!._id,
    wardId: gmwWard._id,
    bedId: gmwBed1._id,
    admissionReason: 'Uncontrolled hyperglycemia and IV fluid hydration',
    status: 'Admitted',
    dailyRateSnapshot: gmwWard.dailyRate,
    admittedBy: recepUser._id
  });
  gmwBed1.status = 'Occupied';
  gmwBed1.currentAdmissionId = adm2._id as never;
  await gmwBed1.save();

  await NursingNoteModel.create([
    {
      patientId: createdPatients[3]._id,
      admissionId: adm1._id,
      nurseUserId: createdNurseUsers[0]._id,
      vitals: { bloodPressure: '126/78', heartRate: 72, temperatureC: 36.8, spo2: 98 },
      observationNotes: 'Patient stable post-PCI. Radial puncture site clean with no hematoma. Normal sinus rhythm on monitor.',
      careActions: 'Administered evening antiplatelet dose and recorded 4-hourly vitals.'
    },
    {
      patientId: createdPatients[2]._id,
      admissionId: adm2._id,
      nurseUserId: createdNurseUsers[2]._id,
      vitals: { bloodPressure: '132/84', heartRate: 80, temperatureC: 37.0, spo2: 99 },
      observationNotes: 'Capillary blood glucose improved to 148 mg/dL. Patient tolerating oral diabetic diet well.',
      careActions: 'Checked pre-meal CBG and maintained IV normal saline infusion.'
    }
  ]);

  // 7. 12 Sri Lankan Laboratory Tests (LKR)
  const createdLabTests = await LaboratoryTestModel.create(LAB_TESTS_SEED);
  const labTestMap = new Map(createdLabTests.map((t) => [t.testCode, t]));

  // 8. Pharmacy Categories, Sri Lankan Suppliers & 16 Medicines (LKR)
  const [catCardio, catAntibiotic, catAnalgesic, catDiabetes, catResp, catGastro] =
    await MedicineCategoryModel.create([
      { name: 'Cardiovascular', description: 'Antihypertensives, statins, and antiplatelets' },
      { name: 'Antibiotics', description: 'Broad-spectrum oral and IV antimicrobials' },
      { name: 'Analgesics & Antipyretics', description: 'Pain relief and fever management' },
      { name: 'Endocrine & Diabetes', description: 'Oral hypoglycemics and insulins' },
      { name: 'Respiratory & Allergy', description: 'Bronchodilators and antihistamines' },
      { name: 'Gastrointestinal & Supplements', description: 'PPIs and nutritional therapy' }
    ]);

  const [supSpc, supHemas, supSunshine, supSteuart] = await SupplierModel.create([
    { code: 'SUP-SPC', name: 'State Pharmaceuticals Corporation (SPC)', contactPerson: 'W. M. Senaratne', phone: '+94 11 232 0356', email: 'orders@spc.lk' },
    { code: 'SUP-HEM', name: 'Hemas Pharmaceuticals (Pvt) Ltd', contactPerson: 'D. Jayawardena', phone: '+94 11 473 1731', email: 'supply@hemaspharma.lk' },
    { code: 'SUP-SUN', name: 'Sunshine Healthcare Lanka', contactPerson: 'R. Wijesooriya', phone: '+94 11 470 2400', email: 'hospital@sunshinehealth.lk' },
    { code: 'SUP-GSH', name: 'George Steuart Health (Pvt) Ltd', contactPerson: 'A. Perera', phone: '+94 11 232 6411', email: 'orders@gshealth.lk' }
  ]);

  const soonExpiry = new Date(Date.now() + 18 * 86400_000); // triggers expiring-soon alert
  const medicinesSpec = [
    { sku: 'PARA-500', name: 'Panadol (Paracetamol)', genericName: 'Paracetamol', categoryId: catAnalgesic._id, supplierId: supSpc._id, dosageForm: 'Tablet', strength: '500mg', batchNumber: 'SPC-26-101', expiryDate: new Date('2028-10-31'), unitPrice: 12, stockQuantity: 850, reorderLevel: 100 },
    { sku: 'AMOX-500', name: 'Amoxil', genericName: 'Amoxicillin', categoryId: catAntibiotic._id, supplierId: supSpc._id, dosageForm: 'Capsule', strength: '500mg', batchNumber: 'SPC-26-102', expiryDate: new Date('2028-06-30'), unitPrice: 45, stockQuantity: 420, reorderLevel: 80 },
    { sku: 'AUGM-625', name: 'Augmentin', genericName: 'Co-amoxiclav', categoryId: catAntibiotic._id, supplierId: supHemas._id, dosageForm: 'Tablet', strength: '625mg', batchNumber: 'HEM-26-205', expiryDate: new Date('2028-04-30'), unitPrice: 185, stockQuantity: 260, reorderLevel: 50 },
    { sku: 'AZIT-500', name: 'Azithro', genericName: 'Azithromycin', categoryId: catAntibiotic._id, supplierId: supSunshine._id, dosageForm: 'Tablet', strength: '500mg', batchNumber: 'SUN-26-309', expiryDate: new Date('2028-08-31'), unitPrice: 220, stockQuantity: 180, reorderLevel: 40 },
    { sku: 'ATOR-20', name: 'Atorva', genericName: 'Atorvastatin', categoryId: catCardio._id, supplierId: supHemas._id, dosageForm: 'Tablet', strength: '20mg', batchNumber: 'HEM-26-411', expiryDate: new Date('2028-11-30'), unitPrice: 65, stockQuantity: 500, reorderLevel: 60 },
    { sku: 'LOSA-50', name: 'Losar', genericName: 'Losartan Potassium', categoryId: catCardio._id, supplierId: supSpc._id, dosageForm: 'Tablet', strength: '50mg', batchNumber: 'SPC-26-412', expiryDate: new Date('2028-09-30'), unitPrice: 42, stockQuantity: 440, reorderLevel: 60 },
    { sku: 'ASPI-75', name: 'Ecosprin', genericName: 'Aspirin', categoryId: catCardio._id, supplierId: supSpc._id, dosageForm: 'Tablet', strength: '75mg', batchNumber: 'SPC-26-413', expiryDate: new Date('2028-12-31'), unitPrice: 15, stockQuantity: 620, reorderLevel: 80 },
    { sku: 'CLOP-75', name: 'Plavix', genericName: 'Clopidogrel', categoryId: catCardio._id, supplierId: supSteuart._id, dosageForm: 'Tablet', strength: '75mg', batchNumber: 'GSH-26-414', expiryDate: new Date('2028-07-31'), unitPrice: 110, stockQuantity: 210, reorderLevel: 40 },
    { sku: 'METF-500', name: 'Glucophage', genericName: 'Metformin', categoryId: catDiabetes._id, supplierId: supHemas._id, dosageForm: 'Tablet', strength: '500mg', batchNumber: 'HEM-26-501', expiryDate: new Date('2028-10-31'), unitPrice: 18, stockQuantity: 740, reorderLevel: 100 },
    { sku: 'INSU-GLAR', name: 'Lantus SoloStar', genericName: 'Insulin Glargine', categoryId: catDiabetes._id, supplierId: supSteuart._id, dosageForm: 'Injection', strength: '100IU/mL', batchNumber: 'GSH-26-509', expiryDate: new Date('2028-03-31'), unitPrice: 4800, stockQuantity: 35, reorderLevel: 10 },
    { sku: 'OMEP-20', name: 'Omez', genericName: 'Omeprazole', categoryId: catGastro._id, supplierId: supSunshine._id, dosageForm: 'Capsule', strength: '20mg', batchNumber: 'SUN-26-601', expiryDate: new Date('2028-08-31'), unitPrice: 35, stockQuantity: 520, reorderLevel: 75 },
    { sku: 'CETI-10', name: 'Zyrtec', genericName: 'Cetirizine', categoryId: catResp._id, supplierId: supSunshine._id, dosageForm: 'Tablet', strength: '10mg', batchNumber: 'SUN-26-701', expiryDate: new Date('2028-09-30'), unitPrice: 20, stockQuantity: 390, reorderLevel: 60 },
    { sku: 'SALB-INH', name: 'Ventolin Inhaler', genericName: 'Salbutamol', categoryId: catResp._id, supplierId: supHemas._id, dosageForm: 'Inhaler', strength: '100mcg', batchNumber: 'HEM-26-704', expiryDate: new Date('2028-05-31'), unitPrice: 1450, stockQuantity: 18, reorderLevel: 25 }, // low-stock alert
    { sku: 'CEFT-1G', name: 'Rocephin IV', genericName: 'Ceftriaxone', categoryId: catAntibiotic._id, supplierId: supSteuart._id, dosageForm: 'Injection', strength: '1g Vial', batchNumber: 'GSH-26-802', expiryDate: soonExpiry, unitPrice: 680, stockQuantity: 45, reorderLevel: 15 }, // expiring-soon alert
    { sku: 'VITD-1000', name: 'Calci-D3', genericName: 'Cholecalciferol', categoryId: catGastro._id, supplierId: supSunshine._id, dosageForm: 'Tablet', strength: '1000IU', batchNumber: 'SUN-26-901', expiryDate: new Date('2028-11-30'), unitPrice: 55, stockQuantity: 300, reorderLevel: 40 },
    { sku: 'DICL-50', name: 'Voltaren', genericName: 'Diclofenac Sodium', categoryId: catAnalgesic._id, supplierId: supHemas._id, dosageForm: 'Tablet', strength: '50mg', batchNumber: 'HEM-26-905', expiryDate: new Date('2028-07-31'), unitPrice: 28, stockQuantity: 340, reorderLevel: 50 }
  ];

  const createdMedicines = await MedicineModel.create(medicinesSpec);
  const medMap = new Map(createdMedicines.map((m) => [m.sku, m]));

  await StockMovementModel.create(
    createdMedicines.map((m) => ({
      medicineId: m._id,
      movementType: 'Purchase',
      quantityDelta: m.stockQuantity,
      previousStock: 0,
      newStock: m.stockQuantity,
      unitPriceSnapshot: m.unitPrice,
      batchNumber: m.batchNumber,
      supplierId: m.supplierId,
      reason: 'Opening pharmacy stock balance (Colombo Main Store)',
      performedBy: pharmUser._id
    }))
  );

  // 9. Interconnected Live Clinical & Financial Demo Journeys (LKR)
  const now = new Date();
  const nextWeekday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 9, 30, 0));
  if (nextWeekday.getUTCDay() === 0) nextWeekday.setUTCDate(nextWeekday.getUTCDate() + 1);

  // Journey A: Completed & Paid Visit for Kasun Wijesekara (PAT-2026-000001)
  const apt1Num = await generateSequentialId('APT', 6, true);
  const apt1Start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 9, 0, 0));
  const apt1 = await AppointmentModel.create({
    appointmentNumber: apt1Num,
    patientId: createdPatients[0]._id,
    doctorId: createdDoctors[0]._id, // Dr. Chathura Jayawardena (LKR 5,500)
    departmentId: deptMap.get('CARD')!._id,
    scheduledStart: apt1Start,
    scheduledEnd: new Date(apt1Start.getTime() + 30 * 60_000),
    visitType: 'Consultation',
    reason: 'Annual cardiac wellness & lipid screening',
    status: 'Completed',
    consultationFeeSnapshot: 5500,
    isBilled: true,
    createdBy: recepUser._id
  });

  const opd1Num = await generateSequentialId('OPD', 6, true);
  const opd1 = await OutpatientVisitModel.create({
    visitNumber: opd1Num,
    patientId: createdPatients[0]._id,
    doctorId: createdDoctors[0]._id,
    departmentId: deptMap.get('CARD')!._id,
    appointmentId: apt1._id,
    visitDate: apt1Start,
    chiefComplaint: 'Annual cardiac checkup and mild blood pressure elevation',
    status: 'Completed',
    registeredBy: recepUser._id
  });

  const emr1Num = await generateSequentialId('EMR', 6, true);
  const emr1 = await MedicalRecordModel.create({
    recordNumber: emr1Num,
    patientId: createdPatients[0]._id,
    doctorId: createdDoctors[0]._id,
    appointmentId: apt1._id,
    outpatientVisitId: opd1._id,
    chiefComplaint: 'Routine preventive cardiac evaluation',
    symptoms: 'Occasional morning headache, no chest pain or dyspnea',
    vitals: { bloodPressure: '134/84', heartRate: 70, temperatureC: 36.6, spo2: 99 },
    examinationNotes: 'Heart sounds S1/S2 normal, no murmurs. Chest clear bilaterally.',
    diagnoses: [{ code: 'I10', description: 'Essential (Primary) Hypertension — Stage 1', type: 'Primary' }],
    treatmentPlan: 'Low-salt diet, daily brisk walking, lipid screening, and Losartan 50mg nightly.',
    doctorNotes: 'Review lipid panel and repeat BP log in 4 weeks.'
  });

  const lipidTest = labTestMap.get('LIPID')!;
  const lab1Num = await generateSequentialId('LAB', 6, true);
  const smp1Num = await generateSequentialId('SMP', 6, true);
  const labReq1 = await LabRequestModel.create({
    requestNumber: lab1Num,
    patientId: createdPatients[0]._id,
    doctorId: createdDoctors[0]._id,
    medicalRecordId: emr1._id,
    outpatientVisitId: opd1._id,
    testId: lipidTest._id,
    priceSnapshot: lipidTest.price, // LKR 3,200
    priority: 'Routine',
    status: 'Verified',
    sampleId: smp1Num,
    sampleCollectedAt: apt1Start,
    sampleCollectedBy: labUser._id,
    isBilled: true
  });

  await LabResultModel.create({
    labRequestId: labReq1._id,
    patientId: createdPatients[0]._id,
    parameters: [
      { parameterName: 'Total Cholesterol', value: '188', unit: 'mg/dL', referenceRange: '< 200', flag: 'Normal' },
      { parameterName: 'LDL Cholesterol', value: '104', unit: 'mg/dL', referenceRange: '< 100', flag: 'High' },
      { parameterName: 'HDL Cholesterol', value: '52', unit: 'mg/dL', referenceRange: '> 40', flag: 'Normal' }
    ],
    interpretation: 'Borderline LDL; lifestyle optimization recommended.',
    enteredBy: labUser._id,
    verifiedBy: labUser._id,
    verifiedAt: new Date(),
    isVerified: true
  });

  const losartan = medMap.get('LOSA-50')!;
  const rx1Num = await generateSequentialId('RX', 6, true);
  const rx1 = await PrescriptionModel.create({
    prescriptionNumber: rx1Num,
    patientId: createdPatients[0]._id,
    doctorId: createdDoctors[0]._id,
    medicalRecordId: emr1._id,
    outpatientVisitId: opd1._id,
    items: [
      {
        medicineId: losartan._id,
        medicineNameSnapshot: 'Losar (Losartan 50mg)',
        dosage: '50mg',
        frequency: 'Once daily',
        durationDays: 30,
        quantityPrescribed: 30,
        quantityDispensed: 30,
        unitPriceSnapshot: losartan.unitPrice // LKR 42 x 30 = LKR 1,260
      }
    ],
    status: 'Dispensed',
    dispensedBy: pharmUser._id,
    dispensedAt: new Date(),
    isBilled: true
  });

  const inv1Total = 5500 + 3200 + 30 * 42; // LKR 9,960
  const inv1Num = await generateSequentialId('INV', 6, true);
  const inv1 = await InvoiceModel.create({
    invoiceNumber: inv1Num,
    patientId: createdPatients[0]._id,
    appointmentId: apt1._id,
    outpatientVisitId: opd1._id,
    dueDate: new Date(Date.now() + 14 * 86400_000),
    subtotal: inv1Total,
    discountAmount: 0,
    taxRate: 0,
    taxAmount: 0,
    totalAmount: inv1Total,
    paidAmount: inv1Total,
    balanceAmount: 0,
    paymentStatus: 'Paid',
    createdBy: acctUser._id
  });

  await InvoiceItemModel.create([
    { invoiceId: inv1._id, chargeType: 'Consultation', referenceModel: 'Appointment', referenceId: apt1._id, description: `Consultation (${apt1Num})`, quantity: 1, unitPrice: 5500, lineTotal: 5500 },
    { invoiceId: inv1._id, chargeType: 'Laboratory', referenceModel: 'LabRequest', referenceId: labReq1._id, description: `Lab: ${lipidTest.name} (${lab1Num})`, quantity: 1, unitPrice: 3200, lineTotal: 3200 },
    { invoiceId: inv1._id, chargeType: 'Pharmacy', referenceModel: 'Prescription', referenceId: rx1._id, description: `Pharmacy Dispensing (${rx1Num})`, quantity: 1, unitPrice: 1260, lineTotal: 1260 }
  ]);

  const rcp1Num = await generateSequentialId('RCP', 6, true);
  await PaymentModel.create({
    receiptNumber: rcp1Num,
    invoiceId: inv1._id,
    patientId: createdPatients[0]._id,
    amount: inv1Total,
    type: 'Payment',
    paymentMethod: 'Card',
    transactionReference: 'COMB-CARD-78412',
    verificationStatus: 'Verified',
    submittedByRole: 'STAFF',
    recordedBy: acctUser._id
  });

  // Journey B: Checked-In Patient Waiting in Dr. Chathura's Queue (ready for live demo!)
  const apt2Num = await generateSequentialId('APT', 6, true);
  const apt2Start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 11, 0, 0));
  const apt2 = await AppointmentModel.create({
    appointmentNumber: apt2Num,
    patientId: createdPatients[1]._id, // Kavindu Perera
    doctorId: createdDoctors[0]._id, // Dr. Chathura Jayawardena
    departmentId: deptMap.get('CARD')!._id,
    scheduledStart: apt2Start,
    scheduledEnd: new Date(apt2Start.getTime() + 30 * 60_000),
    visitType: 'Consultation',
    reason: 'Palpitations and exertional fatigue evaluation',
    status: 'Checked In',
    consultationFeeSnapshot: 5500,
    isBilled: false,
    createdBy: recepUser._id
  });

  const opd2Num = await generateSequentialId('OPD', 6, true);
  await OutpatientVisitModel.create({
    visitNumber: opd2Num,
    patientId: createdPatients[1]._id,
    doctorId: createdDoctors[0]._id,
    departmentId: deptMap.get('CARD')!._id,
    appointmentId: apt2._id,
    visitDate: new Date(),
    chiefComplaint: 'Palpitations and exertional fatigue for 3 days',
    status: 'Waiting',
    registeredBy: recepUser._id
  });

  // Journey C: Upcoming Confirmed Appointments across specialties
  const apt3Num = await generateSequentialId('APT', 6, true);
  await AppointmentModel.create({
    appointmentNumber: apt3Num,
    patientId: createdPatients[4]._id, // Tharushi Silva
    doctorId: createdDoctors[3]._id, // Dr. Tharindu Fernando (General Medicine)
    departmentId: deptMap.get('GMED')!._id,
    scheduledStart: nextWeekday,
    scheduledEnd: new Date(nextWeekday.getTime() + 30 * 60_000),
    visitType: 'Follow-Up',
    reason: 'Asthma inhaler review and lung checkup',
    status: 'Confirmed',
    consultationFeeSnapshot: 3800,
    createdBy: recepUser._id
  });

  const apt4Num = await generateSequentialId('APT', 6, true);
  await AppointmentModel.create({
    appointmentNumber: apt4Num,
    patientId: createdPatients[12]._id, // Nethmi Kularatne (Child)
    doctorId: createdDoctors[4]._id, // Dr. Kasun Bandara (Pediatrics)
    departmentId: deptMap.get('PEDI')!._id,
    scheduledStart: new Date(nextWeekday.getTime() + 60 * 60_000),
    scheduledEnd: new Date(nextWeekday.getTime() + 90 * 60_000),
    visitType: 'Consultation',
    reason: 'Pediatric seasonal rhinitis follow-up',
    status: 'Confirmed',
    consultationFeeSnapshot: 4000,
    createdBy: recepUser._id
  });

  // 1 Inpatient EMR + Pending Lab Request + Pending Prescription so Lab & Pharmacy queues are active on day 1
  const emr2Num = await generateSequentialId('EMR', 6, true);
  const emr2 = await MedicalRecordModel.create({
    recordNumber: emr2Num,
    patientId: createdPatients[3]._id,
    doctorId: createdDoctors[0]._id,
    admissionId: adm1._id,
    chiefComplaint: 'Post-angioplasty inpatient ward review',
    symptoms: 'Mild fatigue, no recurrent chest discomfort',
    vitals: { bloodPressure: '126/78', heartRate: 72, temperatureC: 36.8, spo2: 98 },
    diagnoses: [{ code: 'I25.1', description: 'Coronary Artery Disease — Post-PCI Care', type: 'Primary' }],
    treatmentPlan: 'Dual antiplatelet therapy, high-intensity statin, and post-PCI FBC review.'
  });

  const fbcTest = labTestMap.get('FBC')!;
  const lab2Num = await generateSequentialId('LAB', 6, true);
  await LabRequestModel.create({
    requestNumber: lab2Num,
    patientId: createdPatients[3]._id,
    doctorId: createdDoctors[0]._id,
    medicalRecordId: emr2._id,
    admissionId: adm1._id,
    testId: fbcTest._id,
    priceSnapshot: fbcTest.price,
    priority: 'Urgent',
    status: 'Requested',
    clinicalNotes: 'Post-PCI hemoglobin and platelet check'
  });

  const atorva = medMap.get('ATOR-20')!;
  const rx2Num = await generateSequentialId('RX', 6, true);
  await PrescriptionModel.create({
    prescriptionNumber: rx2Num,
    patientId: createdPatients[3]._id,
    doctorId: createdDoctors[0]._id,
    medicalRecordId: emr2._id,
    items: [
      {
        medicineId: atorva._id,
        medicineNameSnapshot: 'Atorva (Atorvastatin 20mg)',
        dosage: '20mg',
        frequency: 'Once nightly',
        durationDays: 30,
        quantityPrescribed: 30,
        quantityDispensed: 0,
        unitPriceSnapshot: atorva.unitPrice
      }
    ],
    status: 'Pending'
  });

  // 10. Today's Attendance Snapshot for Hospital Staff
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const checkIn = new Date(todayUtc.getTime() + 8 * 3600_000);
  await AttendanceModel.create(
    allEmployees.slice(0, 20).map((emp) => ({
      employeeId: emp._id,
      date: todayUtc,
      checkInTime: checkIn,
      status: 'Present',
      notes: 'On duty — Morning Roster',
      recordedBy: adminUser._id
    }))
  );

  logger.info(
    {
      departments: createdDepts.length,
      doctors: createdDoctors.length,
      nurses: createdNurseUsers.length,
      totalEmployees: allEmployees.length,
      patients: createdPatients.length,
      wards: wardsSpec.length,
      labTests: createdLabTests.length,
      medicines: createdMedicines.length,
      currency: 'LKR'
    },
    'Sri Lankan MetroCare HMS professional dataset seeded successfully'
  );
}

if (require.main === module) {
  const shouldReset = process.argv.includes('--reset');
  connectDatabase()
    .then(() => runDemoSeed({ reset: shouldReset }))
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, 'Demo seed failed');
      process.exit(1);
    });
}
