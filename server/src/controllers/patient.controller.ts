import { Request, Response } from 'express';
import { DocumentCategory } from '../models/PatientDocument.model';
import * as patientService from '../services/patient.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientService.listPatients(req.query as Record<string, unknown>, req);
  sendSuccess(req, res, result.items, 'Patients retrieved', 200, result.pagination);
});

export const getOne = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.getPatientById(req.params.id, req);
  sendSuccess(req, res, patient, 'Patient profile retrieved');
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const created = await patientService.createPatient(req.body, req);
  sendSuccess(req, res, created, 'Patient registered successfully', 201);
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const updated = await patientService.updatePatient(req.params.id, req.body, req);
  sendSuccess(req, res, updated, 'Patient record updated');
});

export const archive = asyncHandler(async (req: Request, res: Response) => {
  const archived = await patientService.archivePatient(req.params.id, req);
  sendSuccess(req, res, archived, 'Patient archived');
});

export const uploadDocument = asyncHandler(async (req: Request, res: Response) => {
  const { title, category, isClinical } = req.body as {
    title?: string;
    category?: DocumentCategory;
    isClinical?: string;
  };
  const doc = await patientService.uploadPatientDocument(
    req.params.id,
    req.file,
    {
      title: title || req.file?.originalname || 'Patient Document',
      category: category || 'Other',
      isClinical: isClinical !== undefined ? isClinical === 'true' : undefined
    },
    req
  );
  sendSuccess(req, res, doc, 'Document uploaded successfully', 201);
});

export const downloadDocument = asyncHandler(async (req: Request, res: Response) => {
  const { doc, stream } = await patientService.getPatientDocumentForDownload(
    req.params.id,
    req.params.docId,
    req
  );
  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(doc.originalName)}"`
  );
  stream.pipe(res);
});
