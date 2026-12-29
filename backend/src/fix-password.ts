import { prisma } from './lib/prisma';
import bcrypt from 'bcryptjs';

const fixPassword = async () => {
  const user = await prisma.user.findUnique({ where: { email: 'test@example.com' } });
  
  if (user) {
    const hashedPassword = await bcrypt.hash('password123', 10);
    await prisma.user.update({
      where: { email: 'test@example.com' },
      data: { password: hashedPassword },
    });
    console.log('密码已更新成功！');
  } else {
    console.log('用户不存在');
  }
  
  await prisma.$disconnect();
};

fixPassword().catch((error) => {
  console.error('更新密码失败:', error);
  process.exit(1);
});
