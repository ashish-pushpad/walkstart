import { prisma } from "../database/prisma";
import { ApiError } from "../utils/apiError";

export async function getOrCreateCurrentPayment(userId: string) {
  let payment = await prisma.payment.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  if (!payment) {
    payment = await prisma.payment.create({ data: { userId, amount: 499, status: "UNPAID" } });
  }
  return payment;
}

export async function getPayment(paymentId: string, userId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new ApiError(404, "Payment not found");
  if (payment.userId !== userId) throw new ApiError(403, "Forbidden");
  return payment;
}

export async function markMockPaymentPaid(paymentId: string, userId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new ApiError(404, "Payment not found");
  if (payment.userId !== userId) throw new ApiError(403, "Forbidden");
  return prisma.payment.update({
    where: { id: payment.id },
    data: { status: "PAID", paymentMethod: "MOCK", paidAt: payment.paidAt || new Date() },
  });
}
