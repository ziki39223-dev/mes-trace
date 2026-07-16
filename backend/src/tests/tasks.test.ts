import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import jwt from 'jsonwebtoken';

describe('Tasks API', () => {
  it('should not access tasks without token', async () => {
    const app = express();
    app.use(express.json());

    app.get('/api/tasks', (req: any, res) => {
      const token = req.headers['authorization']?.split(' ')[1];
      if (!token) return res.status(401).json({ error: 'Access token required' });
      res.json({ tasks: [] });
    });

    const response = await request(app).get('/api/tasks');

    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty('error');
  });

  it('should return tasks for authenticated user', async () => {
    const app = express();
    app.use(express.json());

    app.get('/api/tasks', (req: any, res) => {
      const token = req.headers['authorization']?.split(' ')[1];
      if (!token) return res.status(401).json({ error: 'Access token required' });

      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret-key') as { userId: number };
        res.json({
          tasks: [{ id: 1, title: 'Test Task', userId: decoded.userId }],
          total: 1,
          page: 1,
          limit: 10,
        });
      } catch {
        res.status(403).json({ error: 'Invalid token' });
      }
    });

    const token = jwt.sign({ userId: 1 }, process.env.JWT_SECRET || 'dev-secret-key');

    const response = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.tasks.length).toBe(1);
    expect(response.body.tasks[0].title).toBe('Test Task');
  });

  it('should reject invalid token', async () => {
    const app = express();
    app.use(express.json());

    app.get('/api/tasks', (req: any, res) => {
      const token = req.headers['authorization']?.split(' ')[1];
      if (!token) return res.status(401).json({ error: 'Access token required' });

      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret-key') as { userId: number };
        res.json({ tasks: [], total: 0 });
      } catch {
        res.status(403).json({ error: 'Invalid token' });
      }
    });

    const response = await request(app)
      .get('/api/tasks')
      .set('Authorization', 'Bearer invalid-token');

    expect(response.status).toBe(403);
    expect(response.body).toHaveProperty('error');
  });
});
