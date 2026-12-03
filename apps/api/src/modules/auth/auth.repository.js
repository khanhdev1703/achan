// modules/auth/auth.repository.js

import { prisma } from "../../config/database.js";

const authRepository = {
  findUserByEmail(email) {
    return prisma.user.findUnique({
      where: {
        email,
      },
    });
  },

  findUserById(id) {
    return prisma.user.findUnique({
      where: {
        id,
      },
    });
  },

  createUser(data) {
    return prisma.user.create({
      data,
    });
  },

  countStudents() {
    return prisma.user.count({
      where: {
        role: "STUDENT",
      },
    });
  },

  createRefreshToken(data) {
    return prisma.refreshToken.create({
      data,
    });
  },

  findRefreshToken(tokenHash) {
    return prisma.refreshToken.findUnique({
      where: {
        tokenHash,
      },
      include: {
        user: true,
      },
    });
  },

  // Mỗi tài khoản chỉ giữ một phiên: refresh xoay token trên cùng bản ghi
  // thay vì tạo thêm dòng mới.
  rotateRefreshToken(id, data) {
    return prisma.refreshToken.update({
      where: {
        id,
      },
      data,
    });
  },

  deleteRefreshTokenByHash(tokenHash) {
    return prisma.refreshToken.deleteMany({
      where: {
        tokenHash,
      },
    });
  },

  deleteRefreshTokensForUser(userId) {
    return prisma.refreshToken.deleteMany({
      where: {
        userId,
      },
    });
  }
};

export default authRepository;
