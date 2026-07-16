import express from 'express';
import { prisma } from '../server';
import { authenticateToken } from '../middleware/auth';
import { createTaskSchema, updateTaskSchema } from '../schemas';
import { TaskStatus, TaskPriority } from '@prisma/client';

const router = express.Router();

router.use(authenticateToken);

router.get('/', async (req, res) => {
  try {
    const { status, priority, tag, page = 1, limit = 10, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

    const filters: any = {
      userId: req.user!.userId,
    };

    if (status) {
      filters.status = status;
    }

    if (priority) {
      filters.priority = priority;
    }

    if (search) {
      filters.OR = [
        { title: { contains: search as string, mode: 'insensitive' } },
        { description: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const validSortFields = ['createdAt', 'dueDate', 'priority', 'status'];
    const sortField = validSortFields.includes(sortBy as string) ? sortBy : 'createdAt';
    const order = (sortOrder === 'asc' || sortOrder === 'desc') ? sortOrder : 'desc';

    const tasks = await prisma.task.findMany({
      where: filters,
      include: { tags: true },
      skip,
      take: Number(limit),
      orderBy: { [sortField]: order },
    });

    const total = await prisma.task.count({ where: filters });

    res.json({ tasks, total, page: Number(page), limit: Number(limit) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: Number(req.params.id) },
      include: { tags: true },
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.userId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch task' });
  }
});

router.post('/', async (req, res) => {
  try {
    const validation = createTaskSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.errors[0].message });
    }

    const { title, description, status, priority, dueDate, tagIds } = validation.data;

    const task = await prisma.task.create({
      data: {
        title,
        description,
        status: status || TaskStatus.PENDING,
        priority: priority || TaskPriority.MEDIUM,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        userId: req.user!.userId,
        tags: tagIds?.length ? { connect: tagIds.map((id) => ({ id })) } : undefined,
      },
      include: { tags: true },
    });

    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create task' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const existingTask = await prisma.task.findUnique({
      where: { id: Number(req.params.id) },
    });

    if (!existingTask) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (existingTask.userId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const validation = updateTaskSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.errors[0].message });
    }

    const { title, description, status, priority, dueDate, completedAt, tagIds } = validation.data;

    const task = await prisma.task.update({
      where: { id: Number(req.params.id) },
      data: {
        title,
        description,
        status,
        priority,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        completedAt: completedAt ? new Date(completedAt) : null,
        tags: tagIds?.length ? { set: tagIds.map((id) => ({ id })) } : undefined,
      },
      include: { tags: true },
    });

    res.json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update task' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const existingTask = await prisma.task.findUnique({
      where: { id: Number(req.params.id) },
    });

    if (!existingTask) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (existingTask.userId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.task.delete({ where: { id: Number(req.params.id) } });

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

module.exports = router;
export default router;
