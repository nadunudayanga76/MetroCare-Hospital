import { env } from './env';

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: `${env.HOSPITAL_NAME} — HMS REST API`,
    version: '1.0.0',
    description:
      'Enterprise Hospital Management System RESTful API (`/api/v1`) with JWT authentication, rotated HTTP-only refresh cookies, granular RBAC, and MongoDB Atlas persistence.'
  },
  servers: [
    {
      url: env.API_PREFIX,
      description: 'Version 1 API'
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT'
      }
    }
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'API Liveness Check',
        responses: {
          '200': {
            description: 'Service is alive'
          }
        }
      }
    },
    '/health/ready': {
      get: {
        tags: ['System'],
        summary: 'API & MongoDB Readiness Check',
        responses: {
          '200': { description: 'Service and database are ready' },
          '503': { description: 'Database unavailable' }
        }
      }
    }
  }
};
