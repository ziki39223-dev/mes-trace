import express from 'express';
import { prisma } from '../server';
import { authenticateToken } from '../middleware/auth';
import { createTagSchema, updateTagSchema } from '../schemas';

const router = express.Router();

router.use(authenticateToken);

router.get('/', async (req, res) => {
  try {
    const tags = await prisma.tag.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(tags);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tags' });
  }
});

router.post('/', async (req, res) => {
  try {
    const validation = createTagSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.errors[0].message });
    }

    const { name, color } = validation.data;

    const tag = await prisma.tag.create({
      data: {
        name,
        color: color || '#6366f1',
        userId: req.user!.userId,
      },
    });

    res.status(201).json(tag);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create tag' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const existingTag = await prisma.tag.findUnique({
      where: { id: Number(req.params.id) },
    });

    if (!existingTag) {
      return res.status(404).json({ error: 'Tag not found' });
    }

    if (existingTag.userId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const validation = updateTagSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: validation.error.errors[0].message });
    }

    const { name, color } = validation.data;

    const tag = await prisma.tag.update({
      where: { id: Number(req.params.id) },
      data: { name, color },
    });

    res.json(tag);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update tag' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const existingTag = await prisma.tag.findUnique({
      where: { id: Number(req.params.id) },
    });

    if (!existingTag) {
      return res.status(404).json({ error: 'Tag not found' });
    }

    if (existingTag.userId !== req.user!.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await prisma.tag.delete({ where: { id: Number(req.params.id) } });
    res.json({ message: 'Tag deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete tag' });
  }
});

module.exports = router;
export default router;
