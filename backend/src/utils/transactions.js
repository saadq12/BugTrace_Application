import mongoose from "mongoose";

export const supportsTransactions = () => {
  const topologyType =
    mongoose.connection.getClient()?.topology?.description?.type;
  return ["ReplicaSetWithPrimary", "Sharded"].includes(topologyType);
};

export const withOptionalTransaction = async (
  transactionOperation,
  standaloneFallback,
) => {
  if (!supportsTransactions()) {
    return standaloneFallback();
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await transactionOperation(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
