import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import taskRoutes from './routes/tasks';
import tagRoutes from './routes/tags';
import mesRoutes from './routes/mes';

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/mes', mesRoutes);

app.get('/', (_req, res) => {
  res.send('DevInsight MES Trace API');
});

export default app;
