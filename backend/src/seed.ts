import { prisma } from './server';
import bcrypt from 'bcryptjs';

const seedData = async () => {
  const existingUser = await prisma.user.findUnique({ where: { email: 'test@example.com' } });
  
  if (!existingUser) {
    const hashedPassword = await bcrypt.hash('password123', 10);
    const user = await prisma.user.create({
      data: {
        email: 'test@example.com',
        password: hashedPassword,
        name: 'Test User',
      },
    });

    const tags = await prisma.tag.createMany({
      data: [
        { name: '工作', color: '#ef4444', userId: user.id },
        { name: '个人', color: '#3b82f6', userId: user.id },
        { name: '学习', color: '#22c55e', userId: user.id },
        { name: '紧急', color: '#f97316', userId: user.id },
      ],
    });

    const workTag = await prisma.tag.findFirst({ where: { name: '工作', userId: user.id } });
    const personalTag = await prisma.tag.findFirst({ where: { name: '个人', userId: user.id } });
    const studyTag = await prisma.tag.findFirst({ where: { name: '学习', userId: user.id } });
    const urgentTag = await prisma.tag.findFirst({ where: { name: '紧急', userId: user.id } });

    await prisma.task.createMany({
      data: [
        { title: '完成项目报告', description: '撰写Q3季度项目总结报告', status: 'PENDING', priority: 'HIGH', dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '代码审查', description: '审查团队成员提交的PR代码', status: 'IN_PROGRESS', priority: 'MEDIUM', dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '学习TypeScript高级特性', description: '学习泛型、装饰器等高级特性', status: 'PENDING', priority: 'LOW', dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '购买生活用品', description: '购买牛奶、面包等日常用品', status: 'COMPLETED', priority: 'LOW', userId: user.id },
        { title: '准备周会演示', description: '准备下周一的项目进度演示', status: 'PENDING', priority: 'HIGH', dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '修复登录页面Bug', description: '修复用户反馈的登录页面样式问题', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: new Date(Date.now() + 0.5 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '阅读技术博客', description: '阅读最新的前端技术文章', status: 'PENDING', priority: 'LOW', userId: user.id },
        { title: '整理文档', description: '整理项目API文档', status: 'COMPLETED', priority: 'MEDIUM', userId: user.id },
        { title: '团队聚餐', description: '组织周五团队聚餐活动', status: 'PENDING', priority: 'MEDIUM', dueDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
        { title: '编写单元测试', description: '为核心功能编写单元测试用例', status: 'PENDING', priority: 'HIGH', dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), userId: user.id },
      ],
    });

    const tasks = await prisma.task.findMany({ where: { userId: user.id } });
    const task1 = tasks.find(t => t.title === '完成项目报告');
    const task2 = tasks.find(t => t.title === '代码审查');
    const task3 = tasks.find(t => t.title === '学习TypeScript高级特性');
    const task6 = tasks.find(t => t.title === '修复登录页面Bug');

    if (task1 && workTag) {
      await prisma.task.update({
        where: { id: task1.id },
        data: { tags: { connect: { id: workTag.id } } },
      });
    }
    if (task1 && urgentTag) {
      await prisma.task.update({
        where: { id: task1.id },
        data: { tags: { connect: { id: urgentTag.id } } },
      });
    }
    if (task2 && workTag) {
      await prisma.task.update({
        where: { id: task2.id },
        data: { tags: { connect: { id: workTag.id } } },
      });
    }
    if (task3 && studyTag) {
      await prisma.task.update({
        where: { id: task3.id },
        data: { tags: { connect: { id: studyTag.id } } },
      });
    }
    if (task6 && workTag) {
      await prisma.task.update({
        where: { id: task6.id },
        data: { tags: { connect: { id: workTag.id } } },
      });
    }
    if (task6 && urgentTag) {
      await prisma.task.update({
        where: { id: task6.id },
        data: { tags: { connect: { id: urgentTag.id } } },
      });
    }

    console.log('测试数据已成功添加！');
    console.log('用户: test@example.com / password123');
  } else {
    console.log('测试数据已存在，跳过种子数据添加');
  }

  await prisma.$disconnect();
};

seedData().catch((error) => {
  console.error('添加测试数据失败:', error);
  process.exit(1);
});
